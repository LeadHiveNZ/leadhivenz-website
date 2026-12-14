import { brand } from "@config/brand";
import { Card } from "@/components/ui/Bits";
import type { JobInvoice } from "@/lib/billing/invoices";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/time";

/**
 * One job's invoice, issued by HostFix on the tradie's behalf (src/lib/billing/invoices.ts). The owner and the tradie
 * see the same document: `audience` only changes the line about refunds and GST, which is written to the reader.
 */
export function InvoiceView({ invoice, audience }: { invoice: JobInvoice; audience: "owner" | "tradie" }) {
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const supplier = invoice.supplier.businessName === invoice.supplier.name ? invoice.supplier.name : `${invoice.supplier.businessName} (${invoice.supplier.name})`;
  return (
    <Card className="p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">From</p>
          <p className="font-bold text-ink">{supplier}</p>
          {invoice.supplier.taxNumber ? (
            <p className="text-sm text-muted">{invoice.taxName} number {invoice.supplier.taxNumber}</p>
          ) : (
            <p className="text-sm text-muted">Not registered for {invoice.taxName}</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-muted">{invoice.taxInvoice ? "Tax invoice" : "Invoice"} {invoice.number}</p>
          <p className="text-sm text-muted">{formatDate(invoice.issuedAt, invoice.timezone)}</p>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-sm font-semibold text-muted">To</p>
        <p className="font-bold text-ink">{invoice.recipient.name}</p>
        <p className="text-sm text-muted">
          {invoice.recipient.property}, {invoice.recipient.address}
        </p>
      </div>

      <ul className="mt-6 divide-y divide-line border-y border-line">
        {invoice.lines.map((line, index) => (
          <li key={index} className="flex items-baseline justify-between gap-4 py-2.5">
            <span className="min-w-0 text-ink">{line.label}</span>
            <span className="tabular shrink-0 text-ink">{money(line.cents)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between gap-4">
        <span className="font-bold text-ink">Total</span>
        <span className="tabular font-bold text-ink">{money(invoice.totalCents)}</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        {invoice.taxInvoice
          ? `Includes ${invoice.taxName} of ${money(invoice.taxCents)}.`
          : audience === "owner"
            ? `No ${invoice.taxName} is charged: the tradie is not registered for it.`
            : `No ${invoice.taxName} is charged: you are not registered for it (or your ${invoice.taxName} number is not in your profile).`}
      </p>
      {invoice.refundedCents > 0 && (
        <p className="mt-1 text-sm text-muted">
          {money(invoice.refundedCents)} of this was later refunded to {audience === "owner" ? "you" : "the owner"}.
        </p>
      )}

      <p className="mt-6 text-sm text-muted">
        Job {invoice.jobNumber}: {invoice.title}. Paid by card or bank to {brand.name}, which collects payment for the tradie. Issued by {brand.name} on behalf of the
        tradie named above, who did the work.
      </p>
    </Card>
  );
}
