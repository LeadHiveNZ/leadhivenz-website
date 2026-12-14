import type { ReactNode } from "react";
import { brand } from "@config/brand";

/**
 * The shared look of the legal pages. Plain English, numbered sections,
 * a "last updated" line and a contact line at the end.
 *
 * These pages were written from what the software actually does
 * (docs/LEGAL-TODO.md). They are not legal advice. The plan in DECISIONS.md:
 * a free Community Law review before the first job, and a paid lawyer's
 * review at around 100 properties.
 */
/**
 * `notice` is a boxed line above the page's own words. Used before launch to say that one final version is coming
 * (DECISIONS.md, 2026-12-03); it is not part of the agreement and does not change its version.
 */
/**
 * `operator` names who runs the service on this page's footer, when it differs from `brand.legalName` (the privacy
 * statement names HOSTFIX LIMITED from 9 Dec 2026; the agreements move to the company separately).
 */
export function LegalPage({ title, updated, intro, notice, operator, children }: { title: string; updated: string; intro: string; notice?: string; operator?: string; children: ReactNode }) {
  const contact = brand.contact.email.includes("[EDIT") ? null : brand.contact.email;
  return (
    <main className="flex-1 bg-sand">
      <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-sm font-semibold tracking-wide text-muted uppercase">{brand.name}</p>
        <h1 className="display mt-2 text-3xl text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        {notice ? <p className="mt-5 rounded-xl border border-line bg-white px-4 py-3 text-base font-semibold leading-relaxed text-ink">{notice}</p> : null}
        <p className="mt-5 text-lg leading-relaxed text-ink">{intro}</p>
        <div className="legal mt-8 space-y-8 text-base leading-relaxed text-ink [&_h2]:display [&_h2]:text-xl [&_h2]:text-ink [&_h2]:mt-2 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_strong]:font-semibold">
          {children}
        </div>
        <footer className="mt-12 border-t border-line pt-6 text-sm text-muted">
          <p>
            {operator ?? (brand.legalName.includes("[EDIT") ? brand.name : brand.legalName)}, trading as {brand.name}, New Zealand.
            {contact ? (
              <>
                {" "}
                Questions, requests or complaints about this page:{" "}
                <a href={`mailto:${contact}`} className="font-medium text-brand underline">
                  {contact}
                </a>
                .
              </>
            ) : null}
          </p>
          <p className="mt-2">
            If we cannot sort a privacy complaint with you, you can take it to the Office of the Privacy Commissioner (privacy.org.nz). For other complaints
            you can contact the Commerce Commission (comcom.govt.nz) or the Disputes Tribunal.
          </p>
        </footer>
      </article>
    </main>
  );
}

/**
 * Shown on the owner terms and the tradie agreement until the final versions go out (DECISIONS.md, 2026-12-03):
 * the agreements change once, when the company is registered and the tradies are in place, and everyone is sent
 * that one final version before any job is booked.
 */
export const FINAL_VERSION_NOTICE =
  "This is the pre-launch version. Bookings are not open yet. HostFix is now run by HOSTFIX LIMITED. Once our tradies are in place, we will send you one final version of this agreement to read and accept before any job is booked. Texting is not switched on yet: until it is, the messages this page calls texts come by email or as an app notification.";

export function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`}>
        {n}. {title}
      </h2>
      {children}
    </section>
  );
}
