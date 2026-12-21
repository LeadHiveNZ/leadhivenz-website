import { brand } from "@config/brand";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceView } from "@/components/billing/InvoiceView";
import { PrintButton } from "@/components/ui/Buttons";
import { PageTitle } from "@/components/ui/Bits";
import { requireTradie } from "@/lib/auth/current";
import { tradieJobInvoice } from "@/lib/billing/invoices";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Your invoice" };

type Params = Promise<{ id: string }>;

/**
 * The tradie's copy of the invoice issued in their name (DECISIONS.md, 2026-12-14). The same document the owner got,
 * for the tradie's own books. They never send a second invoice for the job.
 */
export default async function TradieJobInvoicePage({ params }: { params: Params }) {
  const { id } = await params;
  const viewer = await requireTradie(`/tradie/jobs/${id}/invoice`);
  const db = await getDb();
  const invoice = await tradieJobInvoice(db, viewer.tradieId, id);
  if (!invoice) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle
        title={invoice.taxInvoice ? "Tax invoice (your copy)" : "Invoice (your copy)"}
        back={{ href: `/tradie/jobs/${id}`, label: "Job" }}
        action={<PrintButton>Print or save as PDF</PrintButton>}
      />
      <p className="no-print text-sm text-muted">
        {brand.name} sent this invoice to the owner in your name and collected the payment for you. Keep this copy for your books and don&rsquo;t send the owner
        an invoice of your own for this job (in Fergus, mark the job as invoiced through {brand.name}). Your Pay page has a Xero download for the whole month.
      </p>
      <InvoiceView invoice={invoice} audience="tradie" />
    </div>
  );
}
