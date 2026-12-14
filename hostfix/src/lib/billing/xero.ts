import { brand } from "@config/brand";
import type { Db } from "@/lib/db/types";
import { localParts, monthBounds } from "@/lib/time";
import { tradieJobInvoice, type JobInvoice } from "./invoices";

/**
 * XERO DOWNLOADS FOR TRADIES (DECISIONS.md, 2026-12-14).
 *
 * Tradies keep their own books in Xero (often fed from Fergus). HostFix issues the owner's invoice in their name, so
 * they never write one; these two files let them, or their bookkeeper, bring a month of HostFix jobs into Xero in one
 * go, in Xero's own import layout:
 *
 *   sales  one sales invoice per job, the same number (HF-123) and lines as the invoice the owner got, already paid
 *          by the owner. Amounts include GST: choose "Tax inclusive" when importing. A GST-registered tradie's lines
 *          carry GST on income; anyone else's carry no GST. GST is on the full job price, not on the payout.
 *   fees   one bill per job from HostFix for the platform fee. HostFix is not registered for GST yet, so no GST.
 *
 * The bank feed then shows the payout, which is the invoice less the bill: the tradie matches it against both.
 * Account codes are Xero's usual defaults (200 Sales, 429 General Expenses); the tradie can change them on import.
 */

export const XERO_HEADER = [
  "*ContactName", "EmailAddress", "POAddressLine1", "POAddressLine2", "POAddressLine3", "POAddressLine4", "POCity", "PORegion", "POPostalCode",
  "POCountry", "*InvoiceNumber", "Reference", "*InvoiceDate", "*DueDate", "Total", "InventoryItemCode", "*Description", "*Quantity",
  "*UnitAmount", "Discount", "*AccountCode", "*TaxType", "TaxAmount", "TrackingName1", "TrackingOption1", "TrackingName2", "TrackingOption2",
  "Currency", "BrandingTheme",
] as const;

export const SALES_ACCOUNT = "200";
export const FEES_ACCOUNT = "429";
/** HostFix is not registered for GST yet (tradie agreement, section 6). Change this the day it is. */
export const FEE_TAX_TYPE = "No GST";

export type XeroKind = "sales" | "fees";
type Cell = string | number;

/** dd/mm/yyyy in the market's time zone: the date order Xero expects for New Zealand and Australian organisations. */
export function xeroDate(date: Date, timeZone: string): string {
  const p = localParts(date, timeZone);
  return `${String(p.day).padStart(2, "0")}/${String(p.month).padStart(2, "0")}/${p.year}`;
}

function amount(cents: number): string {
  return (cents / 100).toFixed(2);
}

function row(fields: { contact: string; number: string; reference: string; date: string; description: string; cents: number; account: string; taxType: string; currency: string }): Cell[] {
  const cells: Cell[] = XERO_HEADER.map(() => "");
  const set = (name: (typeof XERO_HEADER)[number], value: Cell) => {
    cells[XERO_HEADER.indexOf(name)] = value;
  };
  set("*ContactName", fields.contact);
  set("*InvoiceNumber", fields.number);
  set("Reference", fields.reference);
  set("*InvoiceDate", fields.date);
  set("*DueDate", fields.date);
  set("*Description", fields.description);
  set("*Quantity", 1);
  set("*UnitAmount", amount(fields.cents));
  set("*AccountCode", fields.account);
  set("*TaxType", fields.taxType);
  set("Currency", fields.currency);
  return cells;
}

/** The sales invoice rows for some invoices: one row per invoice line, and a minus line for anything later refunded. */
export function salesRows(jobs: XeroJob[]): Cell[][] {
  const rows: Cell[][] = [];
  for (const { invoice } of jobs) {
    const taxType = invoice.taxInvoice ? incomeTaxType(invoice) : `No ${invoice.taxName}`;
    const base = { contact: invoice.recipient.name, number: invoice.number, reference: `Job ${invoice.jobNumber}: ${invoice.title}`, date: xeroDate(invoice.issuedAt, invoice.timezone), account: SALES_ACCOUNT, taxType, currency: invoice.currency };
    for (const line of invoice.lines) rows.push(row({ ...base, description: line.label, cents: line.cents }));
    if (invoice.refundedCents > 0) rows.push(row({ ...base, description: "Refunded to the owner", cents: -invoice.refundedCents }));
  }
  return rows;
}

/** Xero's name for the rate: "15% GST on Income" in New Zealand, "GST on Income" in Australia. */
function incomeTaxType(invoice: JobInvoice): string {
  return invoice.taxRate === 0.15 ? `15% ${invoice.taxName} on Income` : `${invoice.taxName} on Income`;
}

/** One HostFix job for the Xero files: its invoice, and the platform fee the tradie paid on it. */
export type XeroJob = { invoice: JobInvoice; feeCents: number };

/** The fee bill rows: one bill from HostFix per job with a fee, dated the same day as the job's invoice. */
export function feeRows(jobs: XeroJob[]): Cell[][] {
  return jobs
    .filter((job) => job.feeCents > 0)
    .map(({ invoice, feeCents }) =>
      row({
        contact: brand.name,
        number: `${invoice.number}-FEE`,
        reference: `Job ${invoice.jobNumber}: ${invoice.title}`,
        date: xeroDate(invoice.issuedAt, invoice.timezone),
        description: `${brand.name} platform fee, job ${invoice.jobNumber}`,
        cents: feeCents,
        account: FEES_ACCOUNT,
        taxType: FEE_TAX_TYPE,
        currency: invoice.currency,
      }),
    );
}

/**
 * This tradie's jobs whose invoice is dated in the month (the day the owner paid), oldest first. Keyed by the invoice
 * date, not the payout date, so a job is in one month's files only, however its payout was split.
 */
export async function xeroJobs(db: Db, tradieId: string, month: string, timeZone: string): Promise<XeroJob[]> {
  const { start, end } = monthBounds(month, timeZone);
  const rows = await db.query<{ id: string; fee_cents: number }>(
    `select j.id, greatest(0, j.owner_total_cents - j.tradie_total_cents) as fee_cents
       from public.jobs j
      where j.tradie_id = $1::uuid
        and exists (select 1 from public.payments pay where pay.job_id = j.id and pay.paid_at >= $2::timestamptz and pay.paid_at < $3::timestamptz)
      order by j.number`,
    [tradieId, start.toISOString(), end.toISOString()],
  );
  const jobs: XeroJob[] = [];
  for (const row of rows) {
    const invoice = await tradieJobInvoice(db, tradieId, row.id);
    if (!invoice || invoice.issuedAt < start || invoice.issuedAt >= end) continue;
    jobs.push({ invoice, feeCents: Number(row.fee_cents) });
  }
  return jobs.sort((a, b) => a.invoice.issuedAt.getTime() - b.invoice.issuedAt.getTime());
}
