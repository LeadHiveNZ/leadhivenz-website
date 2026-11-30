import type { Metadata } from "next";
import Link from "next/link";
import { addProperty } from "@/app/actions/owner";
import { ActionForm, Area, Field, RadioCards } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { AreaPicker } from "@/components/properties/AreaPicker";
import { Card, Notice, PageTitle } from "@/components/ui/Bits";
import { requireOwner } from "@/lib/auth/current";
import { getDb } from "@/lib/db";
import { FREE_WORDS, membershipWords, PORTFOLIO_OFFERED, tierPriceLabel } from "@/lib/markets/display";
import { joinableMarkets } from "@/lib/markets/launch";
import { inPreLaunch, preLaunchWords } from "@/lib/markets/stage";
import { listTiers } from "@/lib/markets/store";
import { formatMoney } from "@/lib/money";
import { openPortfolio } from "@/lib/properties/portfolio";
import { listProperties } from "@/lib/properties/service";

export const metadata: Metadata = { title: "Add a property" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function NewPropertyPage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireOwner("/app/properties/new");
  const params = await searchParams;
  const db = await getDb();
  // Live markets first, then the ones in pre-launch (DECISIONS.md, 2026-11-27, second entry): a property can be added in either.
  const live = await joinableMarkets(db);
  const ref = typeof params.ref === "string" ? params.ref.slice(0, 12) : "";

  if (live.length === 0) {
    return (
      <div className="mx-auto max-w-xl">
        <PageTitle title="Add a property" back={{ href: "/app", label: "Home" }} />
        <Notice tone="info" title="We are not open in your area yet">
          We are signing up tradies first so that every job gets a fast answer. We will email you the day we open.{" "}
          <Link href="/owners" className="font-semibold underline underline-offset-2">
            See where we are launching
          </Link>
        </Notice>
      </div>
    );
  }

  // No town in the link: start on the town most of their properties are in, so a Wānaka manager stays in Wānaka.
  const mine = await listProperties(db, viewer.ownerId);
  const usual = live.map((candidate) => ({ candidate, count: mine.filter((property) => property.market === candidate.slug).length })).sort((a, b) => b.count - a.count)[0];
  const market = live.find((candidate) => candidate.slug === params.market) ?? (usual && usual.count > 0 ? usual.candidate : live[0]!);
  const offered = (await listTiers(db, market.slug)).filter((tier) => tier.active);
  // Per-property memberships first. Portfolio is for the whole account, so it is offered as its own choice.
  const tiers = offered.filter((tier) => tier.billingBasis === "per_property");
  // Everything is free (DECISIONS.md, 2026-11-30, fifth entry): the retainer is not offered.
  const portfolioOffer = PORTFOLIO_OFFERED ? (offered.find((tier) => tier.billingBasis === "per_account") ?? null) : null;
  // One free membership and nothing else to choose: no choice is shown at all.
  const onlyFree = !portfolioOffer && tiers.length === 1 && tiers[0]!.monthlyPriceCents === 0 ? tiers[0]! : null;
  const portfolio = await openPortfolio(db, viewer.ownerId, market.slug);
  const preferred = tiers.find((tier) => tier.id === params.tier) ?? tiers[0];
  const early = inPreLaunch(market);

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="Add a property" back={{ href: "/app/properties", label: "Properties" }} intro="Two minutes. You can change any of this later." />
      <p className="-mt-2 mb-4 text-sm text-muted">
        Got a list?{" "}
        <Link href={`/app/properties/import${live.length > 1 ? `?market=${market.slug}` : ""}`} className="font-semibold text-brand underline underline-offset-2">
          Add many at once
        </Link>{" "}
        by pasting a spreadsheet.
      </p>

      {live.length > 1 && (
        <div className="mb-4 rounded-2xl border border-line bg-surface p-4">
          <p className="font-bold text-ink">Which town is it in?</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {live.map((candidate) => (
              <Link
                key={candidate.slug}
                href={`/app/properties/new?market=${candidate.slug}${ref ? `&ref=${encodeURIComponent(ref)}` : ""}`}
                aria-current={candidate.slug === market.slug ? "true" : undefined}
                className={`flex min-h-12 items-center justify-center rounded-xl border-2 px-3 py-2 text-center font-bold ${candidate.slug === market.slug ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand"}`}
              >
                {candidate.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {early && (
        <div className="mb-4">
          <Notice tone="info" title={preLaunchWords.title(market.name)}>
            Add your properties now and you are ready on day one. It is free, and no card is needed yet. We&rsquo;ll email you the day we go live.
          </Notice>
        </div>
      )}

      <Card className="sm:p-7">
        <ActionForm action={addProperty} className="space-y-5">
          <input type="hidden" name="market" value={market.slug} />
          <input type="hidden" name="ref" value={ref} />
          <Field label="What do you call this place?" name="name" required maxLength={80} placeholder="Lakeview Apartment" hint="Just for you, to tell your properties apart." />
          <Field label="Street address" name="addressLine1" required maxLength={120} autoComplete="address-line1" placeholder="14B Lake Esplanade" />
          <Field label="Unit, floor or building (optional)" name="addressLine2" maxLength={120} autoComplete="address-line2" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Suburb or town" name="suburb" required maxLength={60} autoComplete="address-level2" placeholder={market.name} />
            <Field label="Postcode" name="postcode" maxLength={10} inputMode="numeric" autoComplete="postal-code" />
          </div>
          <AreaPicker areas={market.areas} elsewhere={live.filter((candidate) => candidate.slug !== market.slug).map((candidate) => ({ name: candidate.name, areas: candidate.areas }))} />
          <Area
            label="How does a tradie get in?"
            name="accessNotes"
            rows={4}
            maxLength={1500}
            placeholder="Lockbox by the front door, code 4821. Park on the street. Water shut-off is under the kitchen sink."
            hint="Only shown to the tradie who takes a job, never before. If the tradie can't get in, the call-out is charged, so keep it right. Changing a code after a job is up to you."
          />
          <Area
            label="Anything a tradie should know to stay safe?"
            name="hazards"
            rows={3}
            maxLength={1500}
            placeholder="Steep drive, park at the top. Roof access only from the back deck. Older home: possible asbestos in the ceiling. Friendly dog next door."
            hint="Shown to tradies before they accept, so they can come prepared. Under health and safety law we share the duty to warn them of hazards you know of."
          />
          {portfolio ? (
            <>
              <input type="hidden" name="tierId" value={portfolio.tierId} />
              <p className="rounded-xl bg-tint px-4 py-3 text-ink">
                This property joins your Portfolio. There is nothing to pay for it on its own: your one monthly retainer covers it
                {portfolio.status === "active" || portfolio.status === "past_due"
                  ? " from today."
                  : early
                    ? ` once bookings open in ${market.name} and you start the retainer on the Billing page.`
                    : " once you start the retainer on the Billing page."}
              </p>
              <p className="text-sm text-muted">Your retainer follows how many properties you have, from the next monthly payment. Jobs are charged at the fixed price when they are done.</p>
            </>
          ) : onlyFree ? (
            <>
              <input type="hidden" name="tierId" value={onlyFree.id} />
              <p className="rounded-xl bg-tint px-4 py-3 font-semibold text-ink">{FREE_WORDS}</p>
              <p className="text-sm text-muted">
                {early
                  ? `No card is needed yet. You add one the day bookings open in ${market.name}.`
                  : "On the next screen you add your card. Nothing is charged today."}
              </p>
            </>
          ) : (
            <>
              <RadioCards
                name="tierId"
                legend="Choose a membership"
                defaultValue={preferred?.id}
                options={[
                  ...tiers.map((tier) => ({
                    value: tier.id,
                    title: tier.name,
                    detail: membershipWords(tier, market),
                    right: tierPriceLabel(tier, market.currency),
                  })),
                  ...(portfolioOffer
                    ? [{
                        value: portfolioOffer.id,
                        title: `${portfolioOffer.name}: for 10 or more properties`,
                        detail: "One monthly retainer for your whole account, banded by how many properties you have. Every property you add after this joins it.",
                        right: `from ${formatMoney(portfolioOffer.monthlyPriceCents, market.currency)} a month`,
                      }]
                    : []),
                ]}
              />
              <p className="text-sm text-muted">
                {early
                  ? `Nothing is charged now, and no card is needed yet. You add one the day bookings open in ${market.name}. Jobs are charged at the fixed price when they are done.`
                  : "Nothing is charged now. On the next screen you add your card. Jobs are charged at the fixed price when they are done."}
              </p>
            </>
          )}
          <SubmitButton pendingLabel="Saving..." className="w-full">
            Save and continue
          </SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
