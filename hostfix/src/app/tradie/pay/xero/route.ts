import { requireTradie } from "@/lib/auth/current";
import { XERO_HEADER, feeRows, salesRows, xeroJobs, type XeroKind } from "@/lib/billing/xero";
import { now } from "@/lib/clock";
import { toCsv } from "@/lib/csv";
import { getDb } from "@/lib/db";
import { getMarket } from "@/lib/markets/store";
import { isMonthKey } from "@/lib/months";
import { getTradie } from "@/lib/tradies/service";
import { monthKey } from "@/lib/time";

/**
 * A month of HostFix jobs as a Xero import file (src/lib/billing/xero.ts). `?month=2026-12&kind=sales` gives the
 * sales invoices (Business > Invoices > Import), `kind=fees` the fee bills (Business > Bills to pay > Import).
 */
export async function GET(request: Request) {
  const viewer = await requireTradie("/tradie/pay");
  const url = new URL(request.url);
  const kind: XeroKind = url.searchParams.get("kind") === "fees" ? "fees" : "sales";
  const db = await getDb();
  const tradie = await getTradie(db, viewer.tradieId);
  const market = tradie ? await getMarket(db, tradie.market) : null;
  if (!tradie || !market) return new Response("We could not find your tradie profile.", { status: 404, headers: { "Cache-Control": "no-store" } });

  const thisMonth = monthKey(now(), market.timezone);
  const asked = url.searchParams.get("month");
  const month = isMonthKey(asked) && asked <= thisMonth ? asked : thisMonth;
  const jobs = await xeroJobs(db, tradie.id, month, market.timezone);
  const rows = kind === "fees" ? feeRows(jobs) : salesRows(jobs);

  return new Response(toCsv([[...XERO_HEADER], ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hostfix-${kind === "fees" ? "fee-bills" : "sales-invoices"}-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
