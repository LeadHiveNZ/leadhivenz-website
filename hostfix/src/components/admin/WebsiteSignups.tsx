import { bringInAllWebsiteSignups, bringInWebsiteSignup } from "@/app/actions/staff-website";
import { ActionForm } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Card, Chip, Notice, SectionTitle } from "@/components/ui/Bits";
import { trades } from "@config/trades";
import { requireStaff } from "@/lib/auth/current";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { listMarkets } from "@/lib/markets/store";
import { fetchWebsiteSignups, importedSignups, planSignup, websiteSyncSecret } from "@/lib/tradies/website";

/**
 * TRADIES WHO SIGNED UP ON THE WEBSITE AND ARE NOT IN THE APP YET (src/lib/tradies/website.ts).
 * Shown at the top of the admin Tradies page, whichever town is open. Nothing here is approved: bringing one in
 * makes them "waiting for approval" with everything they typed and their certificate.
 */
export async function WebsiteSignups() {
  // Private: the lock is here as well as on the page (AGENTS.md, "People only see their own data").
  await requireStaff();
  const key = websiteSyncSecret(env);
  // Not set up (a test site, the demo): say nothing rather than show a problem nobody there can fix.
  if (!key) return null;
  const list = await fetchWebsiteSignups(key);
  if (!list.ok) {
    return (
      <Notice tone="warn" title="Website sign-ups could not be checked">
        {list.reason} Tradies already in the app are below as usual.
      </Notice>
    );
  }
  const db = await getDb();
  const done = await importedSignups(db);
  const markets = await listMarkets(db);
  const slugs = markets.map((market) => market.slug);
  const notIn = list.signups.filter((signup) => !done.has(signup.id));
  // Signed tradies in a town the app has not opened: kept on the website's list, never put in another town.
  const elsewhere = notIn.filter((signup) => planSignup(signup, slugs).market === null);
  const waiting = notIn.filter((signup) => planSignup(signup, slugs).market !== null);
  if (notIn.length === 0) {
    if (list.signups.length === 0) return null;
    // Nothing left to bring in. Say so, and say where they went: a section that just vanishes reads as "it did not
    // work", and a tradie saved in the other town is not in the list the founder is looking at.
    const inApp = await db.query<{ market: string; waiting: number; total: number }>(
      `select market, count(*) filter (where status = 'applied')::int as waiting, count(*)::int as total
         from public.tradies where website_signup_id is not null and status <> 'removed' group by market`,
    );
    const towns = markets
      .map((market) => ({ name: market.name, row: inApp.find((row) => row.market === market.slug) }))
      .filter((town) => town.row)
      .map((town) => `${town.name}: ${town.row!.total} (${town.row!.waiting} waiting for approval)`);
    return (
      <Notice tone="good" title={`All ${list.signups.length} tradies who signed up on the website are in the app`}>
        There is nobody left to bring in, so there is no button. {towns.join(". ")}
        {towns.length > 0 ? ". " : ""}Tap a town above to see its tradies, then tap a tradie&rsquo;s name in the list below to check their insurance and approve them.
      </Notice>
    );
  }
  const label = (keyOf: string) => trades.find((trade) => trade.key === keyOf)?.label ?? keyOf;

  return (
    <section>
      <SectionTitle action={waiting.length > 0 ? <Chip tone="alert">{waiting.length} waiting</Chip> : undefined}>Signed up on the website</SectionTitle>
      {waiting.length > 0 && (
        <p className="mb-3 text-muted">
          These tradies signed the agreement and sent their insurance certificate on hostfix.co.nz. Bring them into the app to check and approve them. Nothing is approved by bringing them in.
        </p>
      )}
      {waiting.length > 1 && (
        <ActionForm action={bringInAllWebsiteSignups} className="mb-3">
          <SubmitButton pendingLabel="Bringing them in...">Bring all {waiting.length} into the app</SubmitButton>
        </ActionForm>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {waiting.map((signup) => {
          const plan = planSignup(signup, slugs);
          const town = markets.find((market) => market.slug === plan.market)?.name ?? plan.market ?? "";
          return (
            <Card key={signup.id}>
              <p className="font-bold text-ink">{signup.businessName ?? signup.fullName}</p>
              <p className="text-sm text-muted">
                {signup.businessName ? `${signup.fullName} · ` : ""}
                {plan.trades.map(label).join(", ") || "No trade the app knows"} · signed {signup.signedAt.slice(0, 10)}
              </p>
              <p className="mt-1.5 text-sm text-muted">
                Goes into <span className="font-semibold text-ink">{town}</span>
                {plan.also.length > 0 ? `, and also takes jobs in ${plan.also.map((slug) => markets.find((market) => market.slug === slug)?.name ?? slug).join(", ")}` : ""}
                {plan.elsewhere.length > 0 ? `. Also ticked, in towns not open yet: ${plan.elsewhere.join(", ")}` : ""}
                {signup.towns ? `. They typed: ${signup.towns}` : ""}
              </p>
              <ActionForm action={bringInWebsiteSignup} className="mt-3">
                <input type="hidden" name="signupId" value={signup.id} />
                <SubmitButton variant="secondary" pendingLabel="Bringing in...">
                  Bring into the app
                </SubmitButton>
              </ActionForm>
            </Card>
          );
        })}
      </div>
      {elsewhere.length > 0 && (
        <Card className="mt-3">
          <p className="font-bold text-ink">
            {elsewhere.length} signed {elsewhere.length === 1 ? "tradie" : "tradies"} in towns not open yet
          </p>
          <p className="mt-1 text-sm text-muted">They have signed the agreement and sent their insurance. They stay on the website&rsquo;s list until their town opens in the app.</p>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            {elsewhere.map((signup) => (
              <li key={signup.id}>
                <span className="font-semibold">{signup.businessName ?? signup.fullName}</span>
                <span className="text-muted">
                  {" "}
                  · {planSignup(signup, slugs).trades.map(label).join(", ") || signup.trades.join(", ")} · {signup.towns || "no town given"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
