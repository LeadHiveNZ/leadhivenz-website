import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceView } from "@/components/billing/InvoiceView";
import { PrintButton } from "@/components/ui/Buttons";
import { PageTitle } from "@/components/ui/Bits";
import { requireOwner } from "@/lib/auth/current";
import { jobInvoice } from "@/lib/billing/invoices";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Invoice" };

type Params = Promise<{ id: string }>;

/** The owner's invoice for one job, issued by HostFix on the tradie's behalf (src/lib/billing/invoices.ts). */
export default async function JobInvoicePage({ params }: { params: Params }) {
  const { id } = await params;
  const viewer = await requireOwner(`/app/jobs/${id}/invoice`);
  const db = await getDb();
  const invoice = await jobInvoice(db, viewer.ownerId, id);
  if (!invoice) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={invoice.taxInvoice ? "Tax invoice" : "Invoice"} back={{ href: `/app/jobs/${id}`, label: "Job" }} action={<PrintButton>Print or save as PDF</PrintButton>} />
      <InvoiceView invoice={invoice} audience="owner" />
    </div>
  );
}
