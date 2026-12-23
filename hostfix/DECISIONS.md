# DECISIONS

What was decided outside the code, and what the code still has to catch up on.
Newest at the top. When a decision here contradicts a comment in the code, this
file wins and the code is wrong.

Written for whoever picks the work up next, human or agent. If you change a
price, a fee or a promise, add a line here saying what and why.

---

## 2026-12-23 — A tradie marked as ready to be paid is checked every day, and sign-in codes really are blanked

Joe asked on 23 December 2026 for the whole app to be tested again after the bank details errors. No price or fee changed.

- **A tradie who set up bank details while Stripe was in test mode stayed "Bank details set up"** after the live key went
  in, so they would have been offered jobs we could not pay them for (found on Clark and Co). The timer only asked about
  accounts still waiting. It now asks about finished ones once a day too. One Stripe does not know, or has stopped paying,
  is marked not ready, the team gets one queue item, and the tradie sees "Add bank details" again
  (`src/lib/tradies/payout-account.ts`). An outage or a permissions error changes nothing. The account number is kept, so
  a wrong key put right marks everybody ready again by itself.
- A tradie whose payouts page Stripe refuses to open was told "nothing to change here in demo mode". They now get the
  real reason, and Joe is emailed when it is a fault.
- **Sign-in codes are blanked in the message log once sent**, in the subject and the body, as the page and the privacy
  policy already said. Before, only links were.
- Admin shows the name of the team member who saw a record check or dealt with a queue item, not their id.
- The first choice and backup note on Admin > Tradies was garbled. Fixed.

Tests: `tests/unit/payout-setup.test.ts`, `tests/unit/failures.test.ts`.

---

## 2026-12-23 — A tradie's test-area payout account is replaced on Stripe's real wording

Ohmwards pressed "Add bank details" on 23 December 2026, the first try on the live key, and got an error. The 15
December fix looked for `resource_missing`, but for a payout account Stripe answers "The provided key does not have
access to account 'acct_...' (or that account does not exist)". `payoutAccountMissing` (`src/lib/payments/gateway.ts`)
now counts both, and `setUpPayouts` makes a new account. An outage, a permissions error, or an account that can
already be paid still changes nothing. Owners' customers do answer `resource_missing`, so that part is unchanged.

Later that day the next block showed: Stripe had not approved HOSTFIX LIMITED's own Connect set-up, so it refused to
make any live tradie account. Only the founder can finish that, in the Stripe dashboard (`SETUP.md`, step 6).

- Until it is approved, a tradie is told bank details can't be added just yet and nothing is wrong at their end, and
  the alert to Joe says what to finish (`PayoutsNotApproved`). Payout alerts now name the tradie.
- Stripe repeats a saved refusal for the same request key for 24 hours, so a tradie who tried before the approval would
  have kept getting it afterwards. `createPayoutAccount` spots a repeated refusal and asks again with a new key.

Tests: `tests/unit/payout-setup.test.ts`.

---

## 2026-12-22 — Reporting a problem: jobs show where you tap, a search box, and the price and send button stay on screen

Joe agreed on 22 December 2026 after a phone review: tapping a kind of problem opened its jobs below all 18 tiles, off the
screen, so it looked like nothing had happened. The form is shared by owners, cleaners, guests and staff
(`src/components/jobs/ReportForm.tsx`).

- One kind's jobs take the place of the tiles, with "See all" to go back. Each kind has a picture (`groupIcon`).
- A search box finds a job by its name or an everyday word (`src/lib/jobs/report-search.ts`).
- Once a job is chosen, the price, the card-hold words and the send button stay on screen.
- **Owners, cleaners and staff must now answer "Is a guest staying?"** ("Not sure" is an answer). The send button is on
  screen before that question is, and unanswered it let the tradie let themselves in. The form asks; the server does not insist.
- The price bar says "Call-out and first hour" for a plumber's job, not "Fixed price" (Joe, 22 December).
- No price, fee or promise changed. Back links across the app are easier to tap.

---

## 2026-12-21 — Response times are promised from the day a town opens; plumbing is not called a fixed price

Joe asked on 21 December 2026 to lock in the fixes from a full test of the app. The public owner pages promised "on site
within 24 hours, or 4 when it's urgent" in Queenstown and Wānaka while neither town is open and Wānaka has no approved
plumber (supply first), and showed plumbing as a fixed price with "no call-out fee on top" after plumbing became the
call-out and first hour, then an hourly rate (2026-12-07).

- New content placeholder `{{once_open}}` (`contentTokens` in `src/lib/content.ts`): empty once a market is live, and
  " from the day we open in <town>" before that. Every response-time promise in `content/landing-owner.md` carries it, and
  the 24h stat on the owner page says the same.
- The owner page and the price list email say plumbing prices are the call-out and the first hour on site, with extra
  time at a fixed hourly rate. The preview is titled "Prices for the common jobs", not "Fixed prices".
- "What does it cost to join?" says the card is added once bookings open (pre-launch takes no card).
- The old founding-deposit return page no longer links back to "the founding member offer" (dropped 17 Nov).
- Texts: the pages still say owners get texts. ClickSend is being switched on at the same time (Joe, 21 Dec).

---

## 2026-12-15 — Joe is emailed the moment a key step in the app fails

The website's tradie sign-up form failed for every full sign-up from 8 to 14 December 2026 and nobody knew. Joe asked
on 15 December 2026 (NZ) for an alert whenever a key step fails. A failure alert is an email to `ALERT_EMAIL_TO`
(hello@hostfix.co.nz), sent straight through Resend, never through the outbox, because the outbox may be what broke.

- **What sends one** (`reportFailure` in `src/lib/ops/failures.ts`):
  - any crash Next.js catches: a page, a button (server action) or an API call (`src/instrumentation.ts`,
    `onRequestError`). Redirects and "not found" are left out (`isControlFlow`). Owner sign-up, adding a property,
    booking a job, sign-in and Admin are all covered this way, because their buttons re-throw anything unexpected;
  - the timer not running at all (`/api/cron/tick`) or any one of its steps failing (`onStepFailed` in `runTick`);
  - a Stripe message that could not be processed, or that failed the signature check (usually a wrong
    `STRIPE_NZ_WEBHOOK_SECRET`, which matters at Stripe go-live);
  - charging a finished job or settling a cancelled one straight after the tap (`src/lib/after.ts`);
  - a sign-in email or text failing on its first try (people are waiting), and any email failing for good after its
    3 tries. Texts failing because texting is not switched on are left out until ClickSend is live;
  - opening Stripe's card, bank or payout pages, and recording what happened on the way back; saving a photo or an
    insurance certificate; reading the website's tradie sign-ups; the LINZ address lookup.
- **Never more than one email an hour for the same problem.** `public.failure_alerts` keeps one row per problem; the
  next email says how many more times it happened. If the database itself is down, it still sends, held back per
  server instead.
- **The dispatcher's queue is unchanged.** Business problems (nobody took a job, a card declined) still go there.
  Failure alerts are for the app itself going wrong.
- The email never carries a sign-in code or a link that opens anything.

---

## 2026-12-15 — Switching Stripe from test to live: test-area leftovers are replaced, not used

Stripe goes live on a **new Stripe account in HOSTFIX LIMITED's name** (not the founder's LeadHive account). The test key
and the live key see different objects, so anything the app saved while in test mode is unknown to the live key:
"No such account/customer ... a similar object exists in test mode" (`resource_missing`). Before this change a tradie
who had opened the test bank-details page (Ohmwards did, 14 Dec) would get "The bank details page could not be
opened" forever after the switch.

- **Tradie bank details** (`setUpPayouts`): a saved payout account Stripe says is missing is dropped and a new one made.
  Any other error is passed on, so an outage or a wrong key never forgets a real account.
- **Owner's customer** (`ensureCustomer`): a saved customer Stripe says is missing, or that was deleted, is replaced.
  The card page then saves the new card against the new customer.
- **Not automatic:** a tradie whose test bank details were finished ("can be paid" in Admin) before the switch stays
  marked as payable, and an owner with a test card saved keeps it. Check both at the switch. Pre-launch keeps no
  owner card, and no tradie had finished the test page by 15 Dec as far as is known.
- The cut-over steps (account, Connect, webhook, keys, first real job) are in `SETUP.md` step 6 and
  `docs/STRIPE-TEST-CHECKLIST.md` section C.

Tests: `tests/unit/stripe-sandbox.test.ts` ("switching Stripe from test to live").

---

## 2026-12-14 — Tradies keep Fergus and Xero: their copy of each invoice, a Xero download, and extra time before Job done

Tradies asked how they invoice HostFix when their parts and invoicing run through Fergus and Xero. They don't: HostFix
already issues the owner's invoice in the tradie's name as their agent (2026-11-24, fourth entry) and pays them through
Stripe. No buyer-created invoice (that only fits HostFix as principal) and no uploading their own invoice (two invoices
for one job). The founder chose to make the existing model easy for a tradie's books, and emailed the 15 signed-up
tradies on 14 Dec 2026 promising the first two items "before your first job".

- **The tradie's copy of each invoice** (`tradieJobInvoice` in `src/lib/billing/invoices.ts`,
  `/tradie/jobs/[id]/invoice`, `InvoiceView` shared with the owner's page). The same document the owner gets, linked
  from the finished job and each line of the Pay statement. It tells them not to send their own invoice and, in
  Fergus, to mark the job as invoiced through HostFix.
- **Xero download** on the Pay page (`src/lib/billing/xero.ts`, `/tradie/pay/xero?month=&kind=sales|fees`), in Xero's
  own import layout. Sales: one invoice per job, same number and lines as the owner's, tax inclusive, "15% GST on Income"
  for a GST-registered tradie with a number on file, else "No GST"; a refund is a minus line. Fees: one bill per job
  from HostFix, "No GST" while HostFix is not registered (`FEE_TAX_TYPE`: change it the day HostFix registers). Both
  keyed by the date the owner paid, so a job is in one month only. Account codes 200 and 429 (Xero defaults).
- **GST on the full price.** A GST-registered tradie owes GST on what the owner paid, not on the payout; the Pay page
  says so beside the downloads. (The "Includes GST of" note on the Paid stat is still worked out from the payout; left
  as it was.)
- **Time went over:** a quote can already be sent any time on site before Job done. The Finish card now says so ("Took
  longer than you quoted, or found more?"). No change to how quotes are approved.
- Still open: the founder's accountant confirming the agent model (unchanged since 2026-11-24).

---

## 2026-12-09 — The privacy statement names HOSTFIX LIMITED and says how verification documents are held

HOSTFIX LIMITED was incorporated on 3 December 2026 (company 9476293, NZBN 9429054128989, registered office 5 Bovett
Place, Wānaka). Joe asked on 9 December 2026 for the privacy statement to name it, and a cleaner prospect asked how
tradie documents are handled.

- `/legal/privacy` names the company (section 1 and the footer, through `LegalPage`'s `operator`). The terms, the
  tradie agreement and `brand.legalName` still say Joe Ingram: moving the contracts is a separate step.
- New paragraph on verification documents, written from the code: the certificate is copied from the website's private
  `tradie-docs` bucket by a 10-minute link and kept in the app's private bucket (`canView`: the tradie and staff only);
  the record check is never copied, only `record_check_seen_at/by`.
- Promise: uploaded record checks and certificates are deleted within 3 months of not being approved or leaving. Nothing
  deletes them automatically yet. Until it does, someone on the team does it by hand.
- Texts are described as coming once texting is switched on (ClickSend is not live).
- The public website's own `/privacy` page (Lovable) was rewritten the same day to match.

---

## 2026-12-07 — Painting is priced by a free quote; small parts stay NZ$20; no retainer for now

Joe's decisions on 7 December 2026, after a full review of every rate against live Admin.

- **Painting: a free visit to quote, then the painter's own price.** Joe did not know what a fair fixed or hourly
  painting price is, so painting is priced by quote. The owner books "Painter" (its own tile on the report form,
  "Free quote"), and the painter comes to look and send a price. **The visit is free** (Joe picked free over the
  NZ$225 call-out credited back, 7 Dec): NZ painters quote for free, and HostFix earns its 15% on the quote once the
  owner approves it. This replaces the NZ$90 + GST an hour idea of 3 December (which had a travel charge that clashed
  with "no travel charge anywhere", 2026-11-26) and the Remarkable Coatings re-price of PT-01 to PT-03.
  - Built as a trade flag, `freeQuote` in `config/trades.ts` (`isFreeQuoteTrade`); painter only. An off-menu job in such
    a trade starts with one NZ$0 line, "Free quote visit" (`initialLines`), so nothing is held, charged or paid for the
    visit, the call-out credit is NZ$0, and "could not get in" or a cancel after Arrived also come to NZ$0.
  - Always booked as **standard** (create, preview, the owner's go-ahead): no urgent, emergency or after-hours on a
    quote visit. The target is the usual 24 hours.
  - **The painter's quote always waits for the owner's yes** (`submitQuote` in `src/lib/jobs/work.ts`), even under the
    property's no-ask limit: the owner booked a price, not the work.
  - Words changed: the report form, the owner's go-ahead card, the tradie's offer page and job page. Tests:
    `tests/unit/free-quote.test.ts`.
  - **Admin, by hand:** switch off PT-01, PT-02 and PT-03 in Queenstown and Wānaka, so painting is only booked by quote.
    The seed file is unchanged (it only fills an empty database).
  - Not changed: the owner terms and the tradie agreement still describe only the paid call-out. They change once,
    with the final version (2026-12-03). A "Not sure" job that staff later move to painter keeps its NZ$225 call-out
    line; staff can adjust it by hand.
- **Small parts included: NZ$20**, as already set (2026-11-23). The NZ$30 in an older review was wrong.
- **No retainer for the first months.** The Portfolio retainer stays hidden (`PORTFOLIO_OFFERED = false`, 2026-11-30)
  and is to be unticked "Offered to new members" in Admin (Queenstown and Wānaka).
- **Heat pump add-ons stay off** (HP-01 extra unit, PV-03 filter clean, NZ$105 each): the app cannot attach an
  add-on to a job yet, and no heat pump technician has checked the price.

---

## 2026-12-07 — Plumbing: NZ$260 call-out and first hour, then the hourly rate

Approved by the founder (7 Dec 2026), after plumbers turned down one fixed price per job ("too many variables").
Migration `20261218000000_plumbing_call_out_first_hour.sql`. No code change.

- **Every plumbing menu job (PL-01 to PL-08, WI-01 to WI-04) in Queenstown and Wānaka is now NZ$260 for the owner,
  NZ$221 for the plumber** (85%; NZ$192.17 + GST). It is the call-out and the first hour on site, whatever the job.
- **After the first hour**: the existing quote at the fixed plumber rate, NZ$170 an hour for the owner (NZ$144.50,
  i.e. NZ$125.65 + GST, for the plumber), in quarter hours, up to NZ$1,000. Over NZ$1,000 the plumber prices it their
  own way and the owner always approves (50% deposit rule unchanged). Parts on top, as before.
- **Surcharges unchanged** and still stack: urgent +NZ$50 (plumber NZ$42.50), emergency +NZ$150 (NZ$127.50), after
  hours +NZ$140 (NZ$119). The plumber's take for the call-out and first hour, before GST: standard 192, urgent 229,
  emergency 303, after hours 296, urgent + after hours 333, emergency + after hours 407.
- **What this sent**: the 7 Dec win-back email to 36 plumbers states exactly these numbers.
- **Not changed, still to decide**: the market-wide off-menu call-out (`diagnosis_fee_cents`, NZ$225 / NZ$190) also
  applies to off-menu plumbing and to "not the job described" on a plumbing job; a per-trade call-out would need code.
  `seed/menu-queenstown.json` keeps the old plumbing prices (it only fills an empty database; the tests use it).

---

## 2026-12-06 — A tradie can work in more than one town

Joe asked on 6 December 2026 why a tradie could not sit in both Queenstown and Wānaka. There was no business reason:
each tradie had been given exactly one market when the app was built. The towns are an hour apart and share tradies
(4 of the first 13 website sign-ups ticked areas in both), and Wānaka had two tradies of its own.

- **One home town, plus any others.** `tradies.market` stays the home town (their hours, their payout account's
  country, their admin page). `tradies.also_markets` is the other towns they take jobs in. `tradies.areas` now holds
  the area keys of every town they work in, so no two towns may use the same area key (`tests/unit/tradie-towns.test.ts`).
- **Every "who is in this town's network" rule asks home or also** (`worksIn` in `src/lib/tradies/service.ts`): who is
  offered a job, who can still accept, first choice and backup, the ready counts, area cover, scorecards, the tradie
  list, after-hours cover, and who is texted about a fee change. Never write `t.market = $1` for that again.
- **Same country and time zone only.** A payout account belongs to one country and a tradie's hours are one set of
  clock times, so a town in another country is refused in words.
- **Staff switch a town on** on the tradie's admin page ("Towns they work in"). Switching one on adds all its areas,
  narrowed on the areas list below; switching it off takes its areas and any slot held there. The tradie sees every
  town's areas on their own profile and can narrow them, but cannot add a town themselves.
- **Website sign-ups**: areas ticked in a second open town make them a tradie there too (`planSignup`, `also`). The
  four already brought in or signed (Sean Du Preez, Sam Burton, Nicholas Vinsen, Mark Taylor) get their Wānaka areas
  from the migration `20261216000000_tradie_also_markets.sql`, matched by website sign-up.
- **Set from their sign-up, not from memory** (Joe, 7 December 2026: "I can't remember which tradie did what"). The
  migration `20261217000000_towns_from_signups.sql` gives each of the 13 website tradies any town and area from their
  sign-up that they are missing, and never takes one away. A sign-up with no boxes ticked who typed both towns
  (HighTech Electrical) works in both, every area; `planSignup` now does the same for anyone new. The migration says
  what it found in the build log ("[database] note: ..."), because `scripts/migrate.ts` now prints notices.
- A first-choice or backup slot is per town: first choice in Queenstown is not first choice in Wānaka until set there.
- NOT DONE: the "Add a tradie" form and the old lead-to-tradie path only set a home town; add other towns on the
  tradie's page afterwards. Scorecard figures are the tradie's whole record, not split by town.

---

## 2026-12-04 — The admin paste adds new access details to properties already there

Joe's decision on 4 December 2026. Managers are sent a property details spreadsheet (Quick and Full versions) to fill
in, and staff paste its "For HostFix" tab into Admin > the owner's page > "Load a list of properties for them". Most
of the people it went to already have some properties in the app, and the paste used to leave an existing address
alone, so the details on the sheet (toby, power board, contacts) never reached the tradie.

- A pasted line for an address the owner already has is still not added again. If it carries access details that are
  not already in that property's notes, they are added underneath, never in place of what is there
  (`addAccessNotesForStaff` in `src/lib/properties/service.ts`, `notesActor` in `saveRowsByTown`).
- Pasting the same list again changes nothing. Details that would take the notes past 3,000 letters are left out and
  the page says how many, to be added by hand.
- Staff loads only. The owner's own "Add many at once" never changes an existing property.
- Each addition is written to the audit log (`property.access_notes_added`) under the staff member.

---

## 2026-12-04 — "Could not get in": call first, then 10 minutes

Joe, 4 December 2026: owners will not always change a lockbox code, and will forget, above all with 10 or more
properties. A call from the door fixes most of these, so the tradie is not paid a call-out for a two-minute fix, the
owner is not charged for one, and there is less to refund or dispute.

- **Who to call, per property.** The property page has "If the tradie can't get in, who should they call?": a name and
  a phone (a manager, cleaner or key holder). Optional; empty means the owner. Same privacy as the owner's number:
  shown only to the tradie who has a job there, while it is under way (`properties.site_contact_name`,
  `site_contact_phone`; migration `20261214000000_site_contact.sql`).
- **Call buttons in the "Could not get in?" box**, in order: the on-site contact, whoever reported the job from the
  property (cleaner, co-host or guest) when it was not the owner, then the owner (`whoToCall` in
  `src/lib/jobs/no-access.ts`). The tradie's own phone makes the call. Each tap writes `job.call_tried` to the job's
  history, once a minute per person, which the owner, the admin job page, the dispute box and the evidence pack show.
- **"I could not get in" opens only after 10 minutes on site and at least one call** (`NO_ACCESS_WAIT_MINUTES`,
  `noAccessBlock`). With no number on file it is the wait alone. The server refuses it too (`reportNoAccess`).
- **The money is unchanged**: the call-out is charged and the tradie paid their share (`noAccessLines`).
- **No texts.** Nothing here sends a text or an alert: ClickSend is not live.
- **Not done:** the agreements are not edited (2026-12-03, "change once"); the new wording is in
  `docs/legal/final-agreements/FINAL-WORDING-DRAFT.md` ("Both agreements: could not get in"). The add-a-property form and the Admin paste do not
  take a contact yet; it is set on each property's page.

---

## 2026-12-04 — Tap to sign in: the sign-in email carries a button as well as the code

An owner (4 Dec 2026) went to fill in her property details from an email, was asked to sign in, and got a code by
email: "that throws me out of the original email". Joe's decision: owners tap to sign in.

- **The sign-in email has a "Sign in to HostFix" button** (`emails.signInCode`, drawn as a button by `emailHtml` in
  `src/lib/notify/outbox.ts`, so no web address is shown). It opens `/s/<link>` (`src/app/s/[token]/page.tsx`).
- **It works in any browser**, including the one inside an email app that never saw the sign-in page: where the
  person was going (and a new owner's sign-up details) is saved with the link (`sign_in_codes.link_next`), not in a
  cookie. After signing in they land on the page they were trying to reach.
- **Opening the link signs nobody in. The page has one "Sign me in" button.** Outlook's Safe Links and work virus
  checkers open every link in an email first; if opening signed in, that would use the one-time link up before the
  owner tapped it. One extra tap is the price of it always working.
- **The code stays**, in the email and its subject, for signing in on a different phone or computer. The link and the
  code are one sign-in (`src/lib/auth/codes.ts`): either one uses up both, both last 10 minutes, a newer email or five
  wrong codes stop both. Only a fingerprint of the link is stored.
- Email only. A code sent by text has no link (texts are not switched on yet).

---

## 2026-12-03 (second entry) — Glazier is a trade

Joe, 3 December 2026: a Queenstown glazier put his hand up (as "Other"), and glaziers must be able to sign up.

- New trade `glazier` ("Glazier") in `config/trades.ts`, no licence and no LBP needed. The same key is on both
  website forms (hand-up and /tradies/join). Owners can now pick "Glazier" for work off the menu.
- Glazing work is quote-first: the off-menu call-out, then the glazier's own price for the glass, approved by the
  owner. No fixed hourly rate (not one of the four rated trades).
- NO glazier menu items yet. Proposed items (GL-01 make safe and measure, GL-02 measure and quote) wait for Joe's
  yes and a price from a local glazier. GD-01 stays a handyman item, switched off.

---

## 2026-12-03 — The owner's own tradie has no 15-minute timer

The founder, 3 Dec 2026: "with the owners, it doesn't go to the next person if their tradie doesn't go within 15
minutes … they have to specifically say they cannot do it, pass on the job … or say a different time … and only if
they pass from then is it go to the next. Because we want to prioritise tradesmen because they know the job, they
know the house, they know the landlord." And: "or the owner can say if the tradie hasn't actioned in a while to try
the next tradie."

- **Who:** the tradie of an own-client pair at that property (made by an invite link from either side), who is
  already first choice there in their trade (2026-11-23). The market's first choice and backup, chosen by our team,
  keep the 15 minutes, as does everyone after them.
- **What:** their offer is held (`offers.held`): no 15 minutes. It moves on only when they pass, or after they suggest
  a later time and the owner sends it on (as before), or when the owner presses **Try the next HostFix tradie** on the
  job page (`tryNextTradie` in `src/lib/dispatch/cascade.ts`). That works like a pass: the job goes to the next stage at
  once, the tradie is told with no mark against them, and they can still take it if nobody else has.
- **The nudge:** the 3-hour "not taken yet" check (counting 7am to 9pm) asks the owner "hasn't replied … Wait, or try
  the next tradie?" instead of "we're ringing round", and the team's queue says to ring that tradie.
- **Safety net:** a held offer still runs out after 7 days (`HELD_OFFER_DAYS`), so no job can wait for ever.
- **Not held:** an emergency (within the hour). It goes to everyone at once, their own tradie included, as before.
- The tradie's offer says "Held" instead of "15 min", and their offer page says there is no time limit.
- **Outside their own tradie's hours, the 15 minutes apply** (the founder, 3 Dec 2026: "that's when the 15 minute
  rule applies"). A job that comes in while their own tradie is outside their working hours does not wait for them:
  it goes to the tradies working now, first choice first, with the usual 15 minutes each.
- STILL OWED: texts are not switched on (2026-12-01, fifth entry), so the owner's nudge and the tradie's "gone to
  another tradie" text are queued but not sent until a text service is connected. The job page shows the button
  either way.

---

## 2026-12-03 — One final agreement, a NZ$1,000 guarantee, and "target" for 24 hours

Joe's decisions on 3 December 2026, after both of us read the Consumer Guarantees Act 1993 and the Fair Trading Act
1986 on legislation.govt.nz. No lawyer has reviewed them.

- **The agreements change once.** When HostFix Limited is registered and the tradie line-up is in place, every owner
  and tradie is sent one final version in the company's name. Until then the owner terms and tradie agreement stay
  as they are: do not edit their wording. Both pages carry a notice saying a final version is coming
  (`FINAL_VERSION_NOTICE` in `src/components/LegalPage.tsx`); the notice is not part of the agreement.
- **The final wording is drafted** in `docs/legal/final-agreements/FINAL-WORDING-DRAFT.md`. It is not live.
- **HostFix is the middleman and pays up to NZ$1,000 on any one job** (the HostFix Guarantee). Anything above that is
  claimed from the tradie's business and its public liability insurer directly.
- **What the Act allows.** An agent in trade is a "supplier" under the Consumer Guarantees Act (s 2), so "we are not
  liable" cannot be written for a consumer (s 43(1), (4)). It can be agreed in writing where both sides are in trade
  and it is fair and reasonable (s 43(2)). The final terms therefore make HostFix a service for properties let or
  managed as a business, and keep the full rights of anyone whose property is not.
- **The owner holds the tradie's details.** From the moment a job is taken, the owner's job page shows the tradie's
  insurer, policy number and current licence numbers (`TradieCover` in `src/lib/jobs/view.ts`,
  `tests/unit/tradie-cover.test.ts`). Built today: before this the owner saw name, business and phone only.
- **"On site within 24 hours" is a target.** The website and the owner welcome email now say "Our target is"
  (Fair Trading Act s 12A: no claim without reasonable grounds when it is made). The owner terms still say
  "Standard: on site within 24 hours" in section 3; that changes with the final version.
- **Counts are properties, not people.** "Over 100 properties signed up" and "over 200 on the launch list" are the
  true forms. Never "100 sign-ups".
- **How a come-back runs** (agreed 3 December 2026). The first tradie gets one chance with a deadline. If they do
  not go back, a partner tradie is sent so the owner is fixed fast, and the cost comes off the first tradie's
  payments (or they are invoiced), up to NZ$1,000. HostFix carries it only when it cannot be recovered, and that
  tradie is off the network. Done by hand for now: there is no "send this come-back to another tradie and bill the
  first" button, and it is not worth building until come-backs are actually happening.
- STILL OWED with the final version: a tick at sign-up that the property is let or managed as a business; owners
  accept the final terms before a first booking; the NZ$1,000 figure replaces "the price of that job"; the tradie
  repays a guarantee payment. Insurance for HostFix Limited itself is not started.

## 2026-12-01 (fifth entry) — An invite is never called "Sent" when the text could not go

1 Dec 2026: an owner used "Bring your own tradie", the screen said "Sent", and the text failed because no text
service is connected (`CLICKSEND_USERNAME`, `CLICKSEND_API_KEY`). The founder only knew from the failed-message
alert. The new owner ad tells owners to invite their tradie, so this would have kept happening.

- While texts are not set up, the owner (and a tradie inviting a client by mobile only) is told "Saved, but not sent:
  texts are not switched on yet. Copy their link below and send it to them yourself" (`src/app/actions/clients.ts`).
- Every invite not yet used shows **Copy their link**, texts or no texts (`src/components/jobs/OwnClients.tsx`).
- The invite page sends a new tradie to the website's sign-up form (`hostfix.co.nz/tradies/join`), the one every
  tradie uses, not the app's older "put your name down" page.
- STILL OWED: a text service. `SETUP.md` (step 5) says ClickSend will not text a New Zealand number until its New
  Zealand registration is approved, 4 to 6 weeks; not re-checked since it was written. Until then offers go by app
  notification and email, and anything to a person with no account and no email cannot be sent by the app.
- STILL OWED: when an invited tradie signs up on the website and is brought into the app, nothing links them to the
  owner's invite: they open their link again and press the button.

## 2026-12-01 (fourth entry) — One link for "how do I get the app?"

The founder wanted a link people can use to "download the app". HostFix is not in the App Store or Google Play: it
is a web app that goes on the home screen (`src/app/manifest.ts`). `/get` is the one link to send: make your account
(owner, or tradie on the website's form), then put it on your home screen, with the steps for that phone
(`src/lib/install.ts`, `src/components/ui/InstallSteps.tsx`). A link opened inside Facebook, Messenger or Instagram
opens in their own browser, which cannot add to a home screen, so those visitors are told to open it in their real
browser first. Most of the founder's traffic comes from there. A real store listing is for after launch.

## 2026-12-01 (third entry) — Ads can link straight to sign-up, and a sign-up counts as a lead

The founder's new owner ad (1 Dec 2026) links straight to `app.hostfix.co.nz/sign-up`, not to the website's lead form:
one form, not two. The owner ad set is judged by Lead events on the Meta Pixel (1592643136002904, the one the
website carries), and the app carried no pixel, so a sign-up from an ad was invisible to Meta.

- `NEXT_PUBLIC_META_PIXEL_ID` is set on Vercel (not a secret). The pixel loads on the public pages only, as before.
- The "Enter your code" page tells the pixel `Lead` once when the person has just sent the owner sign-up form
  (`src/app/(site)/sign-in/code/page.tsx`). It is the form being sent, not the account being made: the account is
  made inside the app, and the privacy page promises nothing inside the signed-in app goes to Meta. That stays true.
- No personal detail is in the event. The server-side copy (CAPI) is still off: no token is set.
- The ad's thumbnail is `public/ads/hostfix-owners-signup-thumb.jpg`.

## 2026-12-01 (second entry) — The owner terms say HostFix is the middleman; no job of NZ$30,000 or more

A commercial lawyer (Downie Stewart, 1 Dec 2026) read the contracts for a fee estimate and listed what was missing.
The founder decided not to pay for a review yet (NZ$450 an hour plus GST, open-ended) and to fix what can be fixed
without one: "HostFix is the middleman … add the building work rules, it's fine … worst case I get a lawyer."
`docs/legal/amendment-pack-2026-12-01/` is the pack a lawyer would be given. **None of this has been checked by a
lawyer.** The owner terms are dated 1 December 2026.

- **The owner terms contradicted themselves.** Section 1 said "We are the business you deal with: you pay us, we pay
  the tradie"; section 7 said "the tradie does the work for you; we arrange it". Now section 1 says each job is a
  separate contract between the owner and the tradie, HostFix is not a party to it, and HostFix acts as the tradie's
  agent to take the booking, collect the payment, issue the invoice and deal with a problem. The tradie agreement
  already said this (section 1).
- **HostFix's own liability is limited** (section 10): the price of the job, no indirect loss, "as far as the law
  allows", and never the rights the Consumer Guarantees Act or Fair Trading Act do not let anyone limit.
- **Problems** (section 8): can be raised at any time (the one day only decides whether the tradie's payment is held);
  our answer is a first answer as the tradie's agent, not a final one; 30 days is the least, not the limit.
- **Building-work rules.** Section 7: how construction work is paid (one payment, or two over NZ$1,000) and that
  nothing limits rights under the Construction Contracts Act 2002, adjudication included. Section 8: the Building
  Act 2004's implied warranties apply as well as the 30-day callback.
- **No job reaches NZ$30,000 through the app** (`JOB_LIMIT_CENTS`, `overJobLimit` in `src/lib/jobs/pricing.ts`;
  `submitQuote`, `addParts`). At that price building work on a home needs its own written contract and disclosure,
  which the app does not give. A quote or parts that would take the job's total there is refused, in words that say
  to arrange the bigger work with the owner directly. By country: a limit is set for NZ only.
- **Left out on purpose, until someone qualified has looked:** that the in-app invoice is a "payment claim", that
  "Something's wrong" is a "payment schedule", and anything about retention money. The amendment pack asks those.
- **STILL OWED, with the company.** The tradie agreement changes wait for HostFix Limited, so tradies agree once, not
  twice: name the company (`brand.legalName`), say the job contract is between tradie and owner, mirror the payment
  and building-work wording, and say that work of NZ$30,000 or more arranged directly with an owner is not "an app job
  finished outside the app" (section 10). Bump `TRADIE_AGREEMENT_VERSION` and the website's copy together.
- **STILL OWED: the 14 days' notice.** Section 11 promises owners an email 14 days before a change that matters. Five
  owners had accounts on 1 Dec 2026, none with a job. The notice is drafted for the founder to approve before sending.
- **Worth getting, not a contract matter:** public liability insurance for HostFix itself.

## 2026-12-01 — Tradies who sign up on the website come into the app with one tap

The founder, 1 Dec 2026: "Why can't I see these on my end in the app?" Nine tradies had signed the agreement and
uploaded their insurance on hostfix.co.nz/tradies/join, and none were in the app. The sign-up form is a separate
system (Lovable) with its own database, and nothing copied a signed tradie across.

- **The admin Tradies page lists them** ("Signed up on the website", whichever town is open) with "Bring into the
  app" on each and "Bring all in". `src/lib/tradies/website.ts`, `src/components/admin/WebsiteSignups.tsx`,
  `src/app/actions/staff-website.ts`.
- **What comes across:** name, business, mobile, email, trades, areas, days and hours, GST, licences, LBP number,
  insurer, policy number, expiry and the certificate file. They arrive "waiting for approval". **Nothing is approved
  by bringing them in**: a person still checks the certificate, the licence register and the record check.
- **The agreement they signed on the website counts**, when it is the current version: `agreement_version` and
  `agreed_at` are set to when they signed there, and the audit entry keeps the website's fingerprint of the text
  they signed (`agreementSha256`). An older version is not recorded, so the app asks them to agree again.
- **No password is shared between the two systems.** The app signs each request with a private key
  it works out from `APP_SECRET` (never stored, never typed anywhere; switched on by `WEBSITE_SIGNUPS=on`), and shows
  the public half at `/api/website-sync-key`; the website's route (`/api/app-tradie-signups`, mirrored in
  `hostfix-landing/lovable/api-app-tradie-signups.ts`) holds only the public key and answers 401 to anything
  unsigned or older than five minutes. If `APP_SECRET` changes, the new public key goes into that route. Certificate links it hands out last ten minutes.
- **One town per tradie, for now.** A tradie row belongs to one market. Someone who ticked areas in both towns is
  saved where they ticked the most, and the other town's areas are written in their notes. STILL OWED: a tradie
  covering both Queenstown and Wānaka gets offers in only one. Three of the first nine are like this, and Wānaka's
  cover depends on it.
- **A tradie from a town the app has not opened is never put in another town.** One who ticked no area and typed
  no Queenstown or Wānaka town (a plumber in Christchurch) is listed apart on the same screen, with no button, until
  their town opens. The founder is posting nationwide from 1 Dec 2026, so these will arrive.
- The website's area keys are not the app's (`lake_hayes_shotover` is `lake-hayes`): `WEBSITE_AREAS` maps them.
  Change both when an area is added.

## 2026-11-30 (fifth entry) — Everything is free: no retainer is offered, and the way in says only "free"

The founder, 30 Nov 2026: "I do not want that. Everything is free. They only have the free option. And nothing more
needs to be said." The add-a-property screen had been offering "Portfolio: for 10 or more properties, from NZ$600 a
month" beside the free membership, and the free one carried "Urgent call-outs (within 4 hours) for NZ$50 extra". Both
made a free sign-up look like it had a catch, in the week owners and managers were being sent the link.

- **The retainer is not offered to anyone.** `PORTFOLIO_OFFERED = false` in `src/lib/markets/display.ts`. The
  add-a-property screen and the Billing page no longer show it, and the server refuses it (`choosePortfolioAction`;
  `addProperty` swaps a retainer membership sent by an old open page for the town's free one). The retainer code and
  its tests stay for the day HostFix charges for something. Only the founder turns it back on.
- **One free membership means no choice is shown.** The add-a-property screen and a property's own page carry the
  membership as a hidden value and say `FREE_WORDS`: "Free to join. No joining fee and no monthly fee. You only pay
  the fixed price of a job when it is done."
- **No surcharge is mentioned on the way in.** `membershipWords` replaces `tierLine` on owner set-up screens. The
  urgent and after-hours surcharges are still shown where they belong: on the price list and where a job is booked,
  before the owner confirms it.
- **Anyone who already picked the retainer is put right** (`20261211000000_retainer_not_offered.sql`): a Portfolio
  chosen but never started is closed and its properties go onto the free membership. Nobody was charged: no town is
  live.

## 2026-11-30 (fourth entry) — The suburb decides the town; a list of addresses is enough

Owners in Wānaka were emailed the sign-up link, and the founder asked why Wānaka was not on the add-a-property
screen. It was, behind a small "Where is it?" toggle that started on Queenstown, so a Wānaka owner saw only
Queenstown's areas. Three changes:

- The town choice is a clear question with two big buttons ("Which town is it in?"), and the screen starts on the town
  most of the owner's properties are in.
- **The suburb decides the town** (`marketForSuburb` in `src/lib/markets/areas.ts`, `src/lib/properties/place.ts`): a
  suburb that is in none of the chosen town's areas and in exactly one other town's is saved in that town, with that
  town's membership of the same kind. The form says so as the suburb is typed.
- Pasting a list ("Add many at once") takes Queenstown and Wānaka addresses together and shows each line's town before
  saving. A line that starts with a street address needs no name (the address is the name), and the first screen
  after sign-up links straight to it, because a manager with 60 properties has a list of addresses, not names.

**Staff can load a list for an owner** (same day, the founder's yes): on the owner's page in the admin area, "Load a
list of properties for them" takes the same paste (`staffLoadProperties` in `src/app/actions/staff.ts`,
`saveRowsByTown` in `src/lib/properties/place.ts`). The owner makes their own account first, which is where they agree
to the terms. Each line goes to its town; an address the owner already has is left out, so pasting twice adds nothing;
the load is written to the audit log under the staff member (`properties.loaded_for_owner`).

Still owed for big managers: one saved card covering every property at go-live (today each is switched on separately),
and the free LINZ address key so map pins place themselves.

## 2026-11-30 (third entry) — Emails carry a button, never a web address

The 36 sign-up emails of 30 Nov went out as plain text with the link written out. An owner on Hotmail saw it as four
lines of "https://aus01.safelinks.protection.outlook.com/?url=..." (Microsoft rewrites every address in mail it
delivers), and the founder said it looked like spam. Earlier batches had a different version of the same fault: links
put through a Gmail draft became google.com/url links that stopped working after a day. From today every email with a
link is HTML with one button (`src/lib/outreach/email.ts`): the rewriting then happens behind the button, out of sight.
The public page's automatic welcome email to a new lead was changed the same day. Emails already sent are not sent
again: their links work, they only look bad for people on Outlook and Hotmail.

## 2026-11-30 (second entry) — The central Queenstown area is renamed

One of the first owners to set up (a Fernhill owner, 30 Nov 2026) could not find Fernhill or Sunshine Bay in the Area
list, and pointed out that "Queenstown Central" is the name of the shopping centre at Five Mile, in Frankton. The area
is now "Central Queenstown, Fernhill & Sunshine Bay" (`config/markets.ts`, migration `20261210000000`). Its key is
unchanged, so nothing already saved moves. "Queenstown Central" typed as a suburb no longer picks an area by itself;
"Central Queenstown" and "Queenstown CBD" do. The public tradie sign-up form shows the same name.

## 2026-11-30 — An owner who has just left their details is not asked to type them again

Ads send owners to the public page (hostfix.co.nz), whose form asks for a name, mobile and email. Its "You're in" card
now sends them on to sign-up here, which asked for the same three things again. From today the public page leaves a
cookie for the whole site (`hf_prefill`, `.hostfix.co.nz`, 30 minutes, name, email and mobile only) and the sign-up
form reads it to fill in its boxes (`src/lib/leads/prefill.ts`). Nothing is saved from it until the owner sends the
sign-up form. The cookie is read as untrusted text. The privacy page's cookie section says so (updated 30 Nov 2026).
On the tradie page the same idea needs no cookie (both forms are on the public site): "put my hand up" now leads
straight on to the full sign-up form with name, mobile and email already filled in.

## 2026-11-27 (third entry) — The first full run against Stripe's real test area; the card page takes cards only

The app's own money code was run against the HostFix Stripe sandbox (`tests/unit/stripe-live.test.ts`, 11 checks, all
passing; skipped unless `LIVE_STRIPE_RUN=1`): the hold at send-out, capture at Job done, cancel before and after Arrived,
a declined hold, a failed charge with the tradie paid from the platform balance, the payout transfer tied to the charge,
a refund with the tradie's share reversed (NZ$50 back: NZ$42.55 reversed), a refund made by hand in Stripe, a goodwill
credit, the billing portal, a tradie payout account and its set-up link, and a NZ$750 BECS debit that cleared.

- **Found and fixed:** `startCardSetup` did not name the payment methods, and Stripe's real page offered "NZ Direct Debit"
  beside "Card". A bank account saved there would have been stored as the owner's card and made their default, and
  every hold on it would fail. The page now passes `allowed_payment_method_types: ["card"]`, and
  `cardFromSetupCheckout` returns nothing unless the saved method is a card.
- **Learned:** a hold on a Visa carries `capture_before` 168 hours out (the app renews 12 hours before whatever Stripe
  says, so nothing changes). A new payout account is not asked for a website. Stripe's messages for the test objects
  reached the live webhook and were ignored with no failed delivery.
- **Not covered by the run** (docs/STRIPE-TEST-CHECKLIST.md lists them): a person sending Stripe's card page and bank
  page (they were opened and read; where the secret key is supplied by a network proxy it is also supplied to the page's
  own calls, and Stripe refuses a card number sent with a secret key), a tradie completing Stripe's bank-details page,
  paid memberships (none on sale), and bank disputes (the live site would raise a real queue item).
## 2026-11-27 (second entry) — Pre-launch mode: owners set up before an area opens

The founder wants owners to **sign up, accept the terms and add all their properties now**, before launch, and be told
"we'll let you know when you can book live jobs". Stripe is still in test mode, so **no card is taken and no job can be
booked until the market is live**. Migration `20261209000000_pre_launch.sql`. Tests: `tests/unit/pre-launch.test.ts`,
`tests/unit/access.test.ts`, `tests/unit/legal.test.ts`, `e2e/prelaunch.spec.ts`, `e2e/prelaunch-soak.spec.ts` (run with `SOAK=50`).

- **A flag on the market, not a new stage**: `markets.pre_launch` (`Market.preLaunch`, default off). It only means something
  while the stage is `waitlist`. **On for Queenstown and Wānaka**, in the migration (a database that has them) and in
  `config/markets.ts` (a fresh one); a market added on the admin screen starts with it off. Three questions, asked everywhere
  instead of the stage itself (`src/lib/markets/stage.ts`): `ownersCanJoin` (live, or waitlist with the flag), `bookingOpen`
  (live), `inPreLaunch` (waitlist with the flag). The words an owner reads are in the same file (`preLaunchWords`).
- **Sign-up** (`/sign-up`) is open when any market has `ownersCanJoin`, read on each visit, and the action checks it too
  (`signUpRefusal`). In pre-launch it says: set up your account and properties now so you're ready on day one; free; no card
  needed yet; add your properties and we'll email you the day bookings open (the email goes to owners who have a property there, so the
  page ties it to adding one). The welcome email says the same. A link with `?market=` carries the area
  through to the first "Add a property".
- **Adding properties** (one, or a pasted spreadsheet: `createProperty`, `createProperties`) works in pre-launch. The property
  is saved as `setup` (not covered) and the owner lands on it with "You're set up. Bookings open soon in {market}. We'll email
  you the day we go live. You'll add a card then, and it's only charged when a job is done." Everything that is only set-up
  stays open: details, area, map pin, access notes, hazards, guest setting, photos, team and groups, printing the QR card,
  bring-your-own-tradie invites, choosing Portfolio.
- **Anything that saves a card, starts a membership or a retainer, or logs a job shows a calm "Opens soon" notice instead of
  the form or button, and the server refuses it in the same words before the payment company is asked for anything**:
  `startMembership`, `startPortfolio`, `activateFreeMembership` (no card is kept), `openCardPage` and `openBankPage`
  (`src/lib/owners/card-pages.ts`, `cardRefusal`), and `createJob` for the owner, their team and their guests (staff can still
  log one by hand, as before). A paste into a pre-launch area never covers a property, even with a card on file from an area
  that is live. An owner who also has a property somewhere that is not in pre-launch keeps their card pages.
- **The public pages reached from set-up** (the guest QR card, the older per-property link, a cleaner's own link) say
  "HostFix isn't open in {market} yet" instead of a form. A cleaner's link is told only the area's name (`waitingForLink`).
- **Going live**: changing the stage from `waitlist` to `live` (`updateMarket`) queues, in the same database step, **one
  message to every owner with a property there that is set up and waiting for its card** (closed accounts aside; an owner
  whose properties there are all covered already has nothing to add and is not written to): an email, "HostFix is live
  in {market}. Add your card to be covered", linking to their property (the list when they have several, Billing when they
  chose Portfolio); a text for an owner with no email address. The dedupe key is `market_live:<market>:<owner>`, so flipping
  the stage back and forth never sends it twice. Audit: `market.went_live` with how many owners, properties and messages.
  After that those owners see the normal add-a-card step. Paused to live is not a launch and sends nothing.
- **Admin > Markets**: a tick box, "Owners can set up their account and properties before launch", and a count of owners and
  properties set up there (and, once live, how many there were that day). The leads screen already shows "Has joined" on a
  lead whose email or mobile made an account, so no new chip was added.
- **Leads**: the owner thank-you page adds one line and link, "Want to be ready on day one? Set up your account and properties
  now.", only while that market is in pre-launch. Nothing is re-sent, and the waiting-list form and the tradie pages are unchanged.
- **Terms** (27 November 2026, section 2): an account and properties can be set up before HostFix opens in an area, it costs
  nothing, no card is taken and no job can be booked until bookings open, and we email when they do.

**Not done, on purpose**: the "Invite to join" button on the leads screen still only shows for a live market (its email says
"we are open"); an invite worded for pre-launch needs the founder's say-so before anything is sent to leads. An owner with
several properties still presses "Cover this property" on each after saving their card once, as before.

## 2026-11-27 — Tradie agreement 27 November 2026: moving it to the company

The agreement's other party is Joe Ingram for now (`brand.legalName`), with HostFix Limited being formed. Section 13
now says the agreement, and everything owed under it, may be transferred to that company, the tradie is told by email,
and nothing else changes, so nobody has to sign again when the company exists. `TRADIE_AGREEMENT_VERSION` is
"27 November 2026"; the public sign-up form (Lovable) carries the same text.

## 2026-11-26 (third entry) — Emergency within the hour; each tradie's own hours instead of an after-hours tick

Approved by the founder. Migration `20261208000000_emergency_and_tradie_hours.sql`. Tests: `tests/unit/emergency.test.ts`
(amounts worked by hand), `tests/unit/cascade.test.ts`, `tests/unit/legal.test.ts`, `tests/unit/messages.test.ts`.
**`TRADIE_AGREEMENT_VERSION` is not bumped here**: the lead bumps it once, after merging the other branch in flight.

**1. A third level, Emergency: on site within 1 hour, NZ$150 more.** Standard (24 hours, no extra), Urgent (4 hours,
NZ$50) and now Emergency (`markets.emergency_surcharge_cents` 15000, `emergency_response_minutes` 60,
`emergency_step_down_minutes` 10; defaults in `defineMarket`, editable on Admin > Markets). `jobs.urgency` takes
`'emergency'` and a job line of kind `'emergency'` (`emergencyLine` in `src/lib/jobs/pricing.ts`).
- **Charged upfront, priced before the owner sends it** (the report form shows all three, with the after-hours call-out on
  top when it applies). PL-01 as an emergency: owner 22500 + 15000 = 37500, tradie 19000 + 12750 = 31750; at 9pm also
  + 14000 / 11900 = 51500 / 43650.
- **Same rule as urgent**: the tradie's share (NZ$150 less 15% = NZ$127.50) is paid, and the owner charged the NZ$150, only
  if the tradie taps Arrived by the deadline (sent out + 60 minutes, `respond_by`, measured exactly like urgent in
  `surchargeVerdict`). Late: the emergency line is void for everyone; the rest of the job is normal.
- **Stacks with after hours**, which keeps its own rule (charged only if the tap is outside working hours).
- **Never included in a membership** (`urgentIncluded` covers urgent only). Kept a paid extra: including it would make the
  NZ$127.50 tradie share a cost to HostFix on every emergency.
- **Sent to everyone at once.** Urgent goes first choice, backup, then everyone (15 minutes each). An emergency skips
  that: one offer to every eligible tradie at once, first choice and backup included, in one wave (no later wave for
  slipping records), first to accept wins. The offer window stays the market's 15 minutes; accepting after it still
  works while nobody else has.
- **Step-down.** No acceptance within `emergency_step_down_minutes` (10): the timer (`stepDownEmergencies`, in the tick)
  texts and emails the owner once (`emergency_step_down`): "nobody free within the hour ... Switch to within 4h and save
  NZ$100?" with the job link. Opening the link changes nothing; the button on the job page (`stepDownToUrgent` ->
  `switchToUrgent`) voids the emergency line, adds the urgent line (NZ$100 less), sets the promise to 4 hours from the
  tap, audits `job.stepped_down`, and starts the offers again as urgent (first choice first, new round). The after-hours
  line stays. The card hold is not re-placed: it stays at the old amount and only the lower price is taken from it at Job
  done, the rest let go. No tap: it keeps looking as an emergency, and the usual "nobody accepted" queue item and
  "still arranging" text apply when offers run out.

**Why charge upfront rather than try first and then upsell**: offering an emergency as a normal job and asking for more
only when nobody bites wastes the critical minutes; it teaches owners and tradies that urgent is free if you wait; the
tradies who already passed will not come back for the same job; and it feels like bait-and-switch. Asking once, with the
price, and stepping *down* (cheaper) when nobody is free is honest in both directions.

**2. Each tradie's own hours instead of "takes after-hours call-outs".** The founder: "don't do an opt-in for
emergencies, do it for every single tradie... just do a time frame that they normally work." `tradies.after_hours` is
gone; `tradies.hours_from` / `hours_to` (half hours, 7 and 16.5 like the market) plus the existing days. The migration
gave tradies who took after-hours work 6am to 10pm and everyone else their market's working hours. Edited with two
selects ("Send me jobs from __ to __") on the tradie's profile, the admin tradie page and Add a tradie.
- **Eligibility** (`eligibleTradies`, one extra condition): an offer, and so its text and app notification, only goes to
  a tradie for whom now, in the market's time, is inside their hours on one of their days. The same for standard, urgent,
  emergency and after-hours. No emergency opt-in anywhere. `canStillTake` is unchanged: a tradie who was offered a job
  inside their hours can still accept it a few minutes after their hours end, and staff can assign anyone.
- **A standard job with nobody in their hours waits** (`jobs.waiting_for_hours_at`, audit `job.waiting_for_hours`):
  the cascade does not go to the dispatcher while someone who could take it later exists; the timer
  (`offerWaitingJobs`, every minute) offers it the moment someone's hours begin. The 3-hour "not taken yet" alert still
  applies. Urgent and emergency never wait: nobody in their hours sends them to the dispatcher, as before.

**3. Urgent and Emergency only offered when someone is on** (the founder: there may be times nobody works after hours).
The report form (and the owner's go-ahead on a guest report) offers Urgent and Emergency only when at least one
tradie who could take that trade (approved, insured, licensed where needed) is inside their hours right now
(`coverNow`/`coverByTrade` in `src/lib/tradies/cover.ts`). Otherwise both are hidden and a plain line says "No one is on
right now. We'll send this to tradies from 7am tomorrow." (the earliest start among those tradies, in the market's time).
Standard can always be booked. The owner and team actions check the same on the server (`rushRefusal`); staff logging
a job are not stopped. The check also counts only tradies who cover the property's area (second entry). Admin >
Markets shows **After-hours cover** per trade: how many approved tradies' hours reach before the market's start or
after its end, or onto a non-working day, and on which days; 0 in red.

## 2026-11-26 (second entry) — Service areas, no travel charge

From the same Queenstown electrician: some properties are 40 minutes each way (Glenorchy, Gibbston, Cardrona). Joe decided:
**no travel charge, anywhere**. Instead each tradie chooses the areas they cover, and a job is only offered to tradies who cover
its property's area. This settles "travel time across town" left open on 2026-11-25.

- **Areas per market** (`ServiceArea` in `config/markets.ts`, saved as `markets.areas`, jsonb). Queenstown: Central Queenstown, Fernhill & Sunshine Bay (renamed 30 Nov 2026)
  (Fernhill, Sunshine Bay, Queenstown Hill), Frankton (Quail Rise, Remarkables Park), Kelvin Heights, Jack's Point & Hanley's Farm,
  Lake Hayes & Shotover Country (Lake Hayes Estate, Shotover Country, Lower Shotover), Arthurs Point, Arrowtown, Gibbston, Glenorchy &
  Kinloch. Wānaka: Wānaka town, Albert Town, Lake Hāwea & Hāwea Flat, Luggate, Cardrona. A market with no areas is one area (every
  tradie covers it); a market added on the admin screen starts with none. No admin screen edits the list yet: change it with a migration.
- **A property's area** (`properties.area`): picked from a list on the add and edit forms, pre-selected from the suburb typed (ignoring
  case, macrons and apostrophes, `areaForSuburb` in `src/lib/markets/areas.ts`). "Not sure" works it out from the suburb on saving. A
  suburb that matches none leaves it empty: **the job is offered to every tradie**, and staff see a nudge on the job page and the owner
  page to set it (`setPropertyAreaForStaff`). Existing properties were matched by suburb in the migration.
- **A tradie's areas** (`tradies.areas`): every area of their market to start with, existing tradies too. They untick areas on their
  profile; staff can change them on the admin tradie page and when adding a tradie. At least one must stay ticked. The public tradie
  sign-up form (a lead) does not ask yet: a tradie made from a lead covers every area until they change it.
- **Offers** (`eligibleTradies`, `canStillTake`, one extra `area` criterion passed from the cascade): only tradies who cover the
  property's area. Checked again at accept. **Staff giving a job to a tradie by hand (Assign) skips the area rule**: the tradie has
  agreed on the phone to go. Nobody covers it: the existing "nobody accepted" path (queue + the owner's "still arranging" text), and the
  queue item says "no tradie covers <area>".
- **Admin > Markets** shows a table of approved tradies per area and trade, so gaps show.
- Words: the tradie agreement (section 3, section 5) and the terms (section 3) say tradies choose their areas, offers only come for
  those areas, and there is no travel charge; privacy lists the areas kept. **The agreement was edited without bumping
  `TRADIE_AGREEMENT_VERSION`: the lead bumps it after merging**, and every tradie agrees again.
- Migration `20261207000000_service_areas.sql`. Tests: `tests/unit/areas.test.ts`.

## 2026-11-26 — Compliance certificates on a job

From a call with a Queenstown electrician: prescribed electrical work needs a Certificate of Compliance (and often an
Electrical Safety Certificate) given to the owner, and gas and some plumbing work have their own. The tradie who did a
job can now attach certificates to it (`src/lib/jobs/certificates.ts`, upload kind `certificate`, PDF/JPG/PNG, with a
label from `CERTIFICATE_LABELS`), from Arrived until `CERTIFICATE_DAYS_AFTER` (60) days after Job done. They are kept with
the job and the property; the owner sees and downloads them on the job page and is emailed when one is added; who may
open the file follows the usual rule for a job's files (staff, the owner, the tradie). Migration
`20261206000000_job_certificates.sql`. Not enforced: the app does not refuse Job done without a certificate (the law puts
that duty on the tradie); the tradie agreement will say to add them when the law needs one, at the next version.

## 2026-11-25 — Queenstown and Wānaka hourly rates up NZ$10

After a call with a Queenstown electrician (normal rate NZ$165 + GST; Queenstown electricians NZ$125-150 + GST for small
jobs; up to 40 minutes each way across town in traffic), Joe raised the owner's hourly rate by NZ$10 in Queenstown and
Wānaka: plumber and electrician NZ$170, gasfitter NZ$180, handyman NZ$120 (GST included; the tradie gets 85%: NZ$144.50,
NZ$144.50, NZ$153, NZ$102, about NZ$10-20 an hour under a tradie's own rate, which Joe judges fair for jobs that come
with no quoting, invoicing or chasing). Saved per market in `trade_rates` (migration
`20261205000000_qt_wanaka_hourly_rates.sql`); the code defaults (`DEFAULT_HOURLY_RATES`) are unchanged for other towns.
Menu prices are unchanged. Travel time across town is still an open question.

## 2026-11-24 (fourth entry) — Tradie agreement approved with changes; invoices on the tradie's behalf; record checks noted; light jobs

Joe went through the tradie agreement and approved it with these changes (version **24 November 2026**, `TRADIE_AGREEMENT_VERSION`;
every tradie agrees again in the app):

- **HostFix is the tradie's agent** (section 1, section 6 "Invoices and GST"). The work is the tradie's supply to the owner; HostFix
  finds the job, sets the price and collects payment for them. HostFix issues the owner's invoice for each job **in the tradie's name**
  (`src/lib/billing/invoices.ts`, `/app/jobs/[id]/invoice`, "Your invoice" on a paid job): a tax invoice with their GST number and the GST
  in the price when they are GST-registered with a number on file, otherwise an invoice with no GST. Prices are the same either way. The
  owner's monthly statement takes its GST the same way (`supplierTax`). HostFix's fee is a charge to the tradie; HostFix is not GST-registered
  yet, so there is no GST in it (the agreement says so). Joe's accountant still to confirm the agent model; if they say principal, this changes.
- **Public liability insurance of at least NZ$1 million** (section 2). Typed in by staff from the certificate; the app does not read the amount.
- **Criminal record check: free, up to 20 working days** (was "about a week"). A person on the team presses "I've seen their record check" on
  the tradie's admin page (`markRecordCheckSeen`, `tradies.record_check_seen_at/by`, audited); **a first approval is refused without it**.
  Only the note is kept, never the record. Licence and LBP register checks were already recorded (`markLicenceVerified`). The agreement and
  privacy policy say what is kept.
- **Staff** (section 9): a tradie's business is responsible for anyone it sends as if it did the job itself; they need any licence the work
  needs, the tradie's insurance cover, and to follow the agreement. Nobody else (another business) may do an accepted job. **Claims caused
  by the tradie's work** are theirs to cover (an indemnity), not anything HostFix caused.
- **If we disagree** (new section 12, for the unfair contract terms rules): talk first; after 20 working days either side may suggest
  mediation, and either side (the tradie or HostFix) may go to the Disputes Tribunal or a court.
- The contract is still in Joe's name (`brand.legalName`) until **HostFix Limited** is formed; then change `legalName` and bump the version.
- **Light jobs.** A bulb is not electrical work; a fitting is. HM-03 "Light bulbs, up to 5" (handyman) now says what it covers, and
  **EL-07 "Light not working, not sure why"** (electrician, first hour, NZ$225 / NZ$190, the same as EL-02) catches sealed LED downlights,
  a new bulb that did not fix it, flickering lights and dead switches. Queenstown's live menu gets both from migration
  `20261204000000_record_check_and_light_jobs.sql`; a new market from `seed/menu-queenstown.json` (111 jobs, 91 on).

## 2026-11-24 (third entry) — Wānaka as its own market, at Queenstown's prices

Joe: "I am launching Queenstown but following up straight away in Wānaka", and "Wānaka and Queenstown prices should be
the same". Wānaka is a second market in `config/markets.ts` (slug `wanaka`, map centre the town), starting on the
waitlist. Its menu and parts list are Queenstown's files (`SHARED_SEED` in `src/lib/db/seed-core.ts`), so the 110 jobs,
the hourly rates, the surcharges, the fee and every setting start identical. Tradies, owners and jobs are separate per
market: a Wānaka job is only offered to tradies on the Wānaka market. After set-up each market's prices are edited on
Admin > Markets, one market at a time: change a price in both if it should stay the same. Going live is switching
Wānaka's stage to live there.

## 2026-11-24 (second entry) — Fixed prices by size, not hours; hourly rates only for plumbers, electricians, gasfitters and handymen, confirmed

(Decided by the founder on 24 Nov 2026, NZ time. No migration. Tests: `tests/unit/trades.test.ts` ("fixed prices by size", amounts worked
by hand from the menu file), `tests/unit/config.test.ts`, `tests/unit/demand-test.test.ts`, `tests/unit/money-flow.test.ts`,
`tests/unit/legal.test.ts`, `tests/unit/status.test.ts`.
**The tradie agreement and owner terms were edited in place, still dated 23 November 2026, with no version bump**: nothing is in production
yet and no tradie has agreed to the earlier text, so nobody needs to agree again. There is no production database either, so the menu
change is a seed edit.)

**1. Fixed prices by size, not hours** (`seed/menu-queenstown.json`: 110 jobs, 90 on the menu at first). The owner picks the size; the price
is fixed. Every new or changed job has a `source`. Owner price = tradie payout / 0.85 to the nearest NZ$5, as before. Searched 24 Nov 2026:
- **Gardening** has a local published rate: Doug the Gardener, Wānaka (dougthegardener.com/services): NZ$80 + GST (NZ$92) per gardener
  per hour, minimum 1 hour of labour, tools, truck and trailer included, travel charged at the hourly rate. Tip fees from QLDC's transfer
  station schedule (from 1 July 2026, GST incl.): green waste small load NZ$8.50, NZ$85 a tonne. Cross-checks: two Queenstown Airtasker
  lawn jobs at NZ$100 (Nov 2025); Crew Cut NZ 2026 guide (regular rounds, cheaper than one-off visits). Queenstown gardeners' wages
  (SEEK, NZ$26-31 an hour) back a business rate of that size. These load **on**.
- **Cleaning** stays on the one Queenstown published rate: Cleaning Mama, one-off NZ$60 + GST (NZ$69) an hour with a 3-hour minimum,
  regular NZ$50 + GST with a 2-hour minimum. **Each one-room clean is a visit on its own, so its price carries the cleaner's travel and a
  minimum: assumed 2 hours at the one-off rate** (NZ$138; the regular minimum, because a HostFix cleaner goes back to the same houses),
  stated in every `source`. Cross-checks: Airtasker NZ fridge-clean tasks NZ$80-100; GrabOne oven and fridge deals NZ$69-89 (Christchurch,
  which has no travel to Queenstown in it). These load **on**.
- **Window cleaning**: no Queenstown, Wānaka or Central Otago window cleaner publishes a price (SS Property Care, Queenstown, water-fed
  pole: quotes only). NZ deal listings (GrabOne: NZ$89 single storey 2 bedrooms inside and out, NZ$179 two storey 4-5 bedrooms) and
  Australian guides (AU$180-330 single, AU$330-500+ two storey) are references only. The single-storey cleans need no ladder, so they are
  priced at the Queenstown cleaning rate and load **on**; two-storey cleans (ladders or a water-fed pole: specialist work) and the add-ons
  load **off** until a local is rung.

| Code | Job | Owner | Tradie | Loads | Where the price came from |
| --- | --- | --- | --- | --- | --- |
| WC-01 | Window clean, single storey, inside and out, up to 3 bedrooms (was "inside and out, up to 2 bedrooms", NZ$190) | 205 | 175 | on | Cleaning Mama one-off, about 3 h (NZ$207) |
| WC-02 | Window clean, two storey, inside and out, up to 3 bedrooms (was "inside and out, 3 or 4 bedrooms", NZ$305, off) | 310 | 265 | off | about 4.5 h at NZ$69; no local price |
| WC-03 | Window clean, single storey, outside only, up to 3 bedrooms (was "outside only, up to 4 bedrooms", NZ$200, off) | 140 | 120 | on | Cleaning Mama, 2-hour minimum (NZ$138) |
| WC-04 | Window clean, two storey, outside only, up to 3 bedrooms | 240 | 205 | off | about 3.5 h at NZ$69; no local price |
| WC-05 | Window clean add-on: each extra bedroom or large glass area | 35 | 30 | off (add-on) | about 30 min at NZ$69 |
| WC-06 | Window clean add-on: skylights or balcony glass | 55 | 45 | off (add-on) | about 45 min at NZ$69 |
| OD-01 | Lawn mow and edges, small (up to 200 square metres) (was "Lawn mow and edges") | 120 | 100 | on | unchanged; Doug, about 1 h with travel; Airtasker Queenstown NZ$100 |
| OD-09 | Lawn mow and edges, medium (200 to 500 square metres) | 165 | 140 | on | Doug, about 1.75 h with travel (NZ$161) |
| OD-10 | Lawn mow and edges, large (500 to 1,000 square metres) | 255 | 215 | on | Doug, about 2.75 h with travel (NZ$253) |
| OD-11 | Garden tidy and weeding, 1 hour | 120 | 100 | on | Doug, 1 h plus travel (NZ$115) |
| OD-02 | Garden tidy and weeding, 2 hours (was "Garden tidy, seasonal", NZ$260) | 205 | 175 | on | Doug, 2 h plus travel (NZ$207) |
| OD-07 | Hedge trim, up to 10 metres, single-storey height (was "up to 20 metres", NZ$225) | 170 | 145 | on | Doug, about 1.75 h (NZ$161) + small green-waste load (NZ$8.50) |
| OD-12 | Hedge trim, 10 to 20 metres, single-storey height | 310 | 265 | on | Doug, about 3.25 h (NZ$299) + about 175 kg of green waste (NZ$15) |
| OD-13 | Green waste removal, one trailer load | 175 | 150 | on | Doug, about 1.5 h to load, drive and tip (NZ$138) + about 400 kg at NZ$85 a tonne (NZ$34) |
| OD-08 | Leaf and storm debris clear-up, up to 2 hours (was NZ$155) | 210 | 180 | on | in step with OD-02, plus a small green-waste load |
| CL-08 | Bathroom clean, one bathroom | 140 | 120 | on | 2-hour minimum (NZ$138) |
| CL-09 | Bedroom clean, one bedroom | 140 | 120 | on | 2-hour minimum (NZ$138) |
| CL-10 | Bedroom clean, two bedrooms | 170 | 145 | on | about 2.5 h with travel (NZ$172.50) |
| CL-11 | Kitchen clean: benches, appliances outside, floors | 170 | 145 | on | about 2.5 h with travel |
| CL-12 | Fridge clean, inside and out | 140 | 120 | on | 2-hour minimum; Airtasker NZ NZ$80-100 |
| CL-13 | Living area clean: lounge and dining | 140 | 120 | on | 2-hour minimum |
| CL-14 | Bedroom and bathroom clean, one of each | 170 | 145 | on | about 2.5 h with travel |
| CL-15 | Kitchen and bathroom clean, one bathroom | 205 | 175 | on | about 3 h with travel (NZ$207, the one-off minimum) |
| CL-16 | Kitchen and living area clean | 205 | 175 | on | about 3 h with travel |
| CL-17 | Oven and fridge clean | 170 | 145 | on | about 2.5 h with travel; GrabOne NZ$69-89 |

- **Codes kept stable where the job is the same kind**: WC-01 stays the single-storey inside-and-out clean, WC-02 the bigger inside-and-out
  clean (now two storey), WC-03 the outside-only clean (now single storey); WC-04 to WC-06 are new. OD-01 (NZ$120) became the **small**
  lawn, unchanged; OD-02 became the 2-hour garden block; OD-07 became the first 10 metres of hedge; OD-09 to OD-13 are new.
- **A job carries one menu item.** `jobs.menu_item_id` is a single item, and the menu file already says "the app cannot attach an add-on to a
  job yet"; the urgent and after-hours add-ons are surcharges on the job, not menu items, so they cannot carry a second clean. No bundling
  was built. Instead the common pairs are items of their own (CL-14 to CL-17), each priced as one visit, and the window add-ons (WC-05,
  WC-06) load off as `isAddOn` like HP-01 and PV-03. An owner who wants three rooms books the nearest pair or a turnover clean, or "Something
  else". The CL-05 oven clean is kept as it was.
- **Naming**: every sized job reads "<job>, <size>", as the gutters, carpets and turnover cleans already did; those were left alone.
  "square metres" rather than "m²", because menu names go into texts and "²" is not a GSM-7 character.
- **A size hint on the owner's job form was not added.** The form's only per-job note is "Worth trying first" (`tryFirst`), which is the
  wrong words for "pick the two-storey option"; the sizes are in the job names instead. The single-storey window descriptions say "No
  ladders: single-storey houses only."
- Every job is still under the NZ$600 approval limit (the dearest is still DS-03 at NZ$575).

**2. Fixed hourly rates stay for four trades, confirmed; every other trade is priced by the job** (`src/lib/jobs/rates.ts`).
The founder: "plumbers and sparkies should have a fixed hourly rate; cleaners and the like are priced by the job." So
`DEFAULT_HOURLY_RATES` is kept exactly as it was: **plumber NZ$160, electrician NZ$160, gasfitter NZ$170, handyman NZ$110** an hour, what
the owner pays, GST included. These are now **confirmed** (no longer "to confirm before launch"), checked against Queenstown 2026 sources on
24 Nov 2026: plumbers NZ$90-150 an hour + GST (callatradie.co.nz/costs/plumbers-in-queenstown; queenstownplumbing.co.nz/our-rates),
electricians NZ$125-150 an hour + GST in Queenstown (tradietools.nz/jobs/electrician-cost-per-hour). NZ$160 including GST is NZ$139
before GST, inside both ranges.
- **Every other trade** (cleaner, window cleaner, gardener, painter, roofer, pest control, carpet cleaner, pool and spa, builder, drainage
  and septic, appliance repair, heat pump, locksmith) has no rate, as before: extra work is the tradie's own price, approved by the owner
  (their yes, or inside their limit). Nothing changed in that path; a test now pins which trades have a rate.
- The setup checklist's "Hourly rates for extra work" item is now **done** ("Confirmed 24 Nov 2026 ...", `src/lib/status.ts`). The Markets
  screen heading lost "(to confirm before launch)" and says which trades have a rate.
- **New, small**: emptying an hourly-rate box on More > Markets now takes away a rate saved there (`clearHourlyRate`, audited
  `market.hourly_rate_cleared`): the trade goes back to its default, or to the tradie's own price. Before, an empty box was ignored, so a
  rate set for a cleaner by mistake could never be removed.
- **Words**: the tradie agreement section 5 keeps its hourly wording for the four trades and now says, naming them from
  `DEFAULT_HOURLY_RATES`, that only plumber, electrician, gasfitter and handyman work has a fixed hourly rate and that every other trade
  quotes extra work its own way, one price including GST, approved by the owner before it starts. Owner terms section 2 says the same. The
  tradie landing page has a new question, "What if there's more work than the job described?". Both legal texts are edited in place, still
  dated 23 November 2026, with no version bump: nothing is in production and no tradie has agreed yet.
- **(Superseded the same day.)** An earlier version of this decision removed all four rates; the founder reversed that before it was
  committed, so nothing of it shipped.

**Decided while building, to confirm with Joe:**
- The 2-hour minimum for a one-room clean (between Cleaning Mama's 2-hour regular and 3-hour one-off minimums). At 3 hours every one-room
  clean would be NZ$205 or more. Ring two Queenstown cleaners.
- Single-storey window cleans are on at the cleaning rate although no window cleaner publishes a price; the two-storey ones wait.
- "Large" lawn is capped at 1,000 square metres (a quarter acre): a fixed price for any size above 500 cannot hold.
- The gardening rate is one Wānaka operator's; the Queenstown figures found are wages and one Airtasker post.
- OD-02 went down (NZ$260 to NZ$205) and OD-07, OD-08 went up, all to the same published hourly rate.
- With add-ons off, a 4-bedroom house has no window clean on the menu yet.

**Not done:** the outreach PDFs and PNGs are not regenerated; the public sign-up form (`hostfix-landing/lovable/join`) still carries the 21 Nov
agreement text.

---

## 2026-11-24 — Every trade a holiday home needs, cleaning first; building work only for an LBP; "Not sure" goes to a person

(Decided by the founder on 24 Nov 2026, NZ time: "add all the trades holiday-home owners need, cleaning first ... imagine how important an
exit clean or an entry clean is". Migration `supabase/migrations/20261203000000_trades_and_trade_needed.sql`, which only adds a queue kind.
Tests: `tests/unit/trades.test.ts` (new, amounts worked by hand from the menu file), `tests/unit/config.test.ts`,
`tests/unit/demand-test.test.ts`. **The tradie agreement and owner terms were edited in place, still dated 23 November 2026, with no version
bump**: nothing is in production yet and no tradie has agreed to the earlier text, so nobody needs to agree again.)

**1. Ten new trades** (`config/trades.ts`; the keys are shared with the separate public sign-up form, so never rename one): `cleaner`
"Cleaner", `window_cleaner` "Window cleaner", `gardener` "Gardener or landscaper", `builder` "Builder (LBP)", `painter` "Painter", `roofer`
"Roofing and gutters", `pest_control` "Pest control", `carpet_cleaner` "Carpet and upholstery cleaning", `pool_spa` "Pool and spa",
`drainage_septic` "Drainage and septic". The eight existing keys are unchanged. Every trade picker (tradie profile, admin, sign-up form on
the site, the owner's off-menu choice, hourly-rate boxes on More > Markets) reads the list, so they all show the new trades.
- **Licences, checked 24 Nov 2026.** Drainlaying is licensed: the Plumbers, Gasfitters and Drainlayers Board says restricted drainlaying
  covers installing, altering or repairing a drain, including connecting a drain to an on-site wastewater system such as a septic tank,
  and doing it unauthorised is illegal (PGDB leaflet, eqc.govt.nz; Drainlaying Registration and Licensing Notice 2016, NZ Gazette). So
  `drainage_septic` has `licenceRequired: true`, like plumbing: its jobs only go to a tradie with a current `drainage_septic` licence on
  file. Restricted building work (residential work that needs a consent and affects the primary structure, weathertightness or certain
  fire safety design) must be done or supervised by a Licensed Building Practitioner (building.govt.nz, "Restricted building work",
  updated Jan 2026). Most of the menu's small builder jobs (a deck board, a door) are not restricted work, so an LBP is the founder's
  rule here, not the law's: **builder jobs only go to a tradie with an LBP number on file** (`lbpRequired` on the trade, `needsLbp`;
  `tradies.lbp_number` at least 2 characters), checked in `eligibleTradies` (offering) and `canStillTake` (accepting and our team
  assigning), and in the coverage count. Staff check the number on the public LBP register (linked from the tradie's page). Re-roofing or
  new cladding is restricted building work: it is always a quote, never a menu job. Pest control, pool and spa, painting, roofing repairs,
  gardening and cleaning need no licence (a pest firm using controlled fumigants needs a HSNO certificate; not a menu job).
- The tradie's home page warns a builder with no LBP number; the staff tradie page lists it among the checks; the offer page says
  "Building work: only for a tradie with an LBP number on file"; the job page marks candidates "no LBP number: cannot be assigned".
- New trades have no fixed hourly rate for extra work (`DEFAULT_HOURLY_RATES` covers four trades): their extra work is priced the
  tradie's own way until a rate is set on More > Markets. **To decide:** rates for cleaning, gardening and building. *(Decided the same day,
  second entry above: the four defaults are confirmed; every other trade, these included, is priced by the job.)*

**2. The menu: 92 jobs** (`seed/menu-queenstown.json`, which only fills an empty database; there is no production database yet). 32 new
jobs, and 7 moved off the handyman to the trade that does them. Every new or moved job has a `source` field saying where its price came
from. Prices include GST, each is the tradie's payout divided by 0.85 to the nearest NZ$5, as for the first 60. Searching on 24 Nov 2026
found that almost no Queenstown operator publishes a price list (cleaners, window and carpet cleaners, pest firms, septic operators and
spa services all quote on request), so:
- **Cleaning** is priced from the one Queenstown published rate found: Cleaning Mama Queenstown (cleaningmamaqueenstown.com, read 24 Nov
  2026), one-off or move-out clean NZ$60 + GST an hour (NZ$69 incl.), 3-hour minimum; regular clean NZ$50 + GST (NZ$57.50), 2-hour
  minimum; times an estimate of the hours (an estimate, stated in each source). Cross-checks: a Queenstown Airtasker 1-bed Airbnb clean
  posted at NZ$130 (Jun 2025); an NZ cost guide (quicktrade, 2025) NZ$380-650 for a 3-bedroom end-of-tenancy clean. These load **on**.
- **Builder, painter, roofer, drain jobs** are priced from the Queenstown labour band this menu already uses (call-out NZ$90-130 plus
  NZ$90-150 for the first hour, ex GST; 2026-11-16 entry) and in step with the existing jobs next to them (HM-13, HM-15, PL-08, WI-04).
  Cross-check: Builderscrack NZ builder profiles NZ$75-85 + GST an hour, LBP work NZ$80 + GST. These load **on**.
- **Everything with no Queenstown figure behind it** carries `needsLocalQuote` and loads **switched off** until someone rings a local:
  WC-02, WC-03, CC-02, CC-03, CC-04, PC-01, PC-02, PC-03, SP-03, DS-02, DS-03 (and SP-02, which was PV-04 and already waiting).
- The septic reference from a Bay of Plenty specialist (NZ$200 fault call-out including the first hour, NZ$400 routine aerated-system
  service) was used only as a reference, as asked: DS-01 sits at the Queenstown plumbing call-out band, DS-02 is the reference plus nothing,
  and waits on a local quote.
- Every job is under the NZ$600 approval limit (the dearest is DS-03 at NZ$575), so the config test that keeps the limit above the menu holds.

| Code | Job | Trade | Owner | Tradie | Loads | Where the price came from |
| --- | --- | --- | --- | --- | --- | --- |
| CL-01 | Turnover, entry or exit clean, studio or 1 bedroom | cleaner | 165 | 140 | on | Cleaning Mama, about 2.5 h; Airtasker Queenstown NZ$130 |
| CL-02 | Turnover, entry or exit clean, 2 or 3 bedrooms | cleaner | 270 | 230 | on | Cleaning Mama, about 4 h |
| CL-03 | Turnover, entry or exit clean, 4 bedrooms or more | cleaner | 410 | 350 | on | Cleaning Mama, about 6 h |
| CL-04 | Deep clean, up to 3 bedrooms | cleaner | 480 | 410 | on | Cleaning Mama one-off rate, about 7 h; quicktrade NZ$380-650 |
| CL-05 | Oven clean, inside, racks and door glass | cleaner | 140 | 120 | on | Cleaning Mama one-off, about 1.5 h plus travel; GrabOne NZ NZ$59-89 |
| CL-06 | Extra-mess clean after a party, up to 3 hours | cleaner | 205 | 175 | on | Cleaning Mama one-off, 3-hour minimum NZ$207 |
| CL-07 | Linen change and beds made, up to 4 beds | cleaner | 120 | 100 | on | Cleaning Mama regular, 2-hour minimum NZ$115 |
| WC-01 | Window clean, inside and out, up to 2 bedrooms (was OD-05) | window_cleaner | 190 | 160 | on | unchanged; Housecall Pro US$115-395 |
| WC-02 | Window clean, inside and out, 3 or 4 bedrooms | window_cleaner | 305 | 260 | off | Housecall Pro US$115-395; in step with WC-01 |
| WC-03 | Window clean, outside only, up to 4 bedrooms | window_cleaner | 200 | 170 | off | Housecall Pro exterior US$96-285 |
| CC-01 | Carpet or upholstery stain treatment (was GD-03) | carpet_cleaner | 210 | 180 | on | unchanged |
| CC-02 | Carpet clean, up to 2 rooms | carpet_cleaner | 165 | 140 | off | Yellow Pages AU AU$25-100 a room, minimum charges |
| CC-03 | Carpet clean, 3 to 5 rooms | carpet_cleaner | 295 | 250 | off | Yellow Pages AU |
| CC-04 | Couch or armchair clean, up to 3 seats | carpet_cleaner | 155 | 130 | off | cleaning hourly rate, about 2 h |
| OD-01 | Lawn mow and edges | gardener (was handyman) | 120 | 100 | on | unchanged; two Queenstown Airtasker lawn jobs at NZ$100 |
| OD-02 | Garden tidy, seasonal | gardener (was handyman) | 260 | 220 | on | unchanged |
| OD-07 | Hedge trim, up to 20 metres, clippings taken away | gardener | 225 | 190 | on | OD-02's rate, about 3 h plus green waste |
| OD-08 | Leaf and storm debris clear-up, up to 2 hours | gardener | 155 | 130 | on | OD-02's rate |
| RF-01 | Gutter clean, single storey (was HM-15) | roofer | 280 | 240 | on | unchanged; Bark NZ NZ$220/320/500 |
| RF-02 | Gutter clean, two storey | roofer | 390 | 330 | on | RF-01 plus about an hour |
| RF-03 | Roof leak, find and make safe, first hour | roofer | 295 | 250 | on | Queenstown labour band |
| RF-04 | Downpipe unblocked or reattached | roofer | 200 | 170 | on | in step with RF-01, about 1.5 h |
| BL-01 | Rot repair, small area: sill, fascia or trim, up to 1 metre | builder | 330 | 280 | on | Queenstown labour band, about 2.5 h; Builderscrack NZ$80 + GST LBP |
| BL-02 | Deck boards replaced, up to 3 | builder | 245 | 210 | on | Queenstown labour band, about 1.5 h |
| BL-03 | Door rehang, or a new internal door hung | builder | 280 | 240 | on | Queenstown labour band, about 2 h |
| BL-04 | Storm or impact damage, make safe, first hour | builder | 270 | 230 | on | Queenstown call-out and first hour NZ$207-322 |
| PT-01 | Paint touch-ups, up to 2 hours | painter | 210 | 180 | on | in step with HM-13 (NZ$235) |
| PT-02 | Repaint one wall or one ceiling, up to 15 square metres | painter | 305 | 260 | on | in step with HM-13, about 3.5 h |
| PT-03 | Repaint one door and frame, or one window frame | painter | 260 | 220 | on | in step with HM-13, about 2.5 h |
| PC-01 | Ant or spider treatment, inside and out | pest_control | 235 | 200 | off | Moneyhub Wellington ant control NZ$150+ |
| PC-02 | Wasp nest removal | pest_control | 175 | 150 | off | Moneyhub Wellington NZ$100-175 |
| PC-03 | Rats or mice: baiting and entry check, first visit | pest_control | 210 | 180 | off | Queenstown labour band, about 1.5 h |
| SP-01 | Spa water balance and filter clean | pool_spa (was handyman) | 175 | 150 | on | unchanged |
| SP-02 | Spa pool drain, clean and refill (was PV-04) | pool_spa | 305 | 260 | off | unchanged, still waiting on a local quote |
| SP-03 | Spa not heating or not running, first-hour diagnosis | pool_spa | 245 | 210 | off | like HP-03 less its licence premium |
| DS-01 | Septic or wastewater system fault, call-out and first hour | drainage_septic | 245 | 210 | on | BoP reference NZ$200; Queenstown plumbing band |
| DS-02 | Aerated wastewater system service | drainage_septic | 470 | 400 | off | BoP reference NZ$400 |
| DS-03 | Septic tank pump-out, standard household tank | drainage_septic | 575 | 490 | off | The Quote Yard QLD AU$350-750; no NZ price published |
| DS-04 | Blocked outside drain or gully trap cleared | drainage_septic | 270 | 230 | on | in step with PL-08 (NZ$245) |

- **Moved, judged clearly right:** lawns and garden tidy to the gardener; the window clean, the carpet stain and the gutter clean to their
  new trades (codes changed to WC-01, CC-01, RF-01 so they sit in the right group); the spa jobs to pool and spa (PV-04 became SP-02).
  Left with the handyman: water blasting, moss treatment, snow clearing, firewood, the BBQ (handymen do these in Queenstown). Moving a job
  means a handyman is no longer offered it; with nobody in the new trade the job goes straight to the queue (point 3) and our team can send
  it to a handyman with one tap.
- **Urgent same-day turnover** uses the existing urgent add-on (NZ$50 more, on site within 4 hours, the cleaner gets NZ$42.50 of it), not a
  separate price; the clean jobs' descriptions say so. Worked: CL-02 urgent, owner 27000 + 5000 = 32000, cleaner 23000 + 4250 = 27250.
- **Guests:** every new job is owner-only (`guestVisible: false`) except PC-02 wasp nest (a guest at the door finds it; still waits for the
  owner's go-ahead like any guest report). A guest who finds the house not cleaned reports "Something else", which goes to the owner.
- **Menu groups** (`src/lib/markets/menu-groups.ts`): Cleaning (CL, WC, CC), Building and painting (BL, PT), Roof and gutters (RF), Pests
  (PC), Drains and septic (DS); gardener jobs stay under Outside, spa under Spa and pool. The owner page's price preview shows CL-02 first.

**3. A job nobody can match goes to a person, never to handymen** (`createJobRecord` in `src/lib/jobs/create.ts`, `advanceCascade` and
`chooseTrade` in `src/lib/dispatch/cascade.ts`, `staffChooseTrade`, `TradeButtons`).
- Before: an off-menu job with "Something else", or no trade, became a handyman job. Now the owner's off-menu choice is the full list of
  trades plus **"Not sure"** (the default until they pick, key `other`). A "Not sure" job (or an unknown trade) keeps the trade `other`. It
  is held on the card and sent out as normal (the call-out, NZ$225), but the cascade does not offer it: it becomes `unfilled` (the owner sees
  "Our team is arranging a tradie") and the queue gets **"Pick the trade for this job"** (`trade_needed`, urgent like "Nobody accepted", so the
  founder is texted too). Staff tap a trade on the queue item or the job page: the job takes that trade and its licence rule, and the offers
  start again from the top (`reoffer`), first choice first. The promise and the price do not change. The owner is not texted "still
  arranging" for it; the 3-hour "nobody has taken it yet" text and alert still apply if staff do not act.
- **A trade nobody in the market does.** The cascade already skipped empty stages and went straight to the queue when nobody could be
  offered a job (it never waited out the 15 minutes). Kept as it was, with clearer words: when no approved tradie in the market has the
  trade at all, the "Nobody accepted" note says so ("no approved tradie in Queenstown is down for "Roofing and gutters" yet ... was not
  offered to anyone"), and the job page offers **"Wrong trade? Send it to another"** (the same one-tap choice) on any job nobody has taken.

**4. Words.** Owner terms section 1 (the kinds of work, LBP and licensed work) and section 3 ("Not sure"); tradie agreement section 2
(drainlaying licence, the LBP number for building jobs) and section 3 (a job is only offered in its trade; "Not sure" is read by our team
first); both landing pages (who we're looking for; a cleaning question; "Not sure who you need?"); RUNBOOK (the new queue item, "no LBP
number"); the More > Markets licence hint.

**Decided while building, to confirm with Joe:**
- The hours behind each clean are estimates at a published Queenstown hourly rate, not quotes; ring two Queenstown cleaners before launch.
- LBP is required for every builder job, even small ones the law does not restrict, as the founder said. A builder without an LBP number can
  still be signed up as a handyman or painter.
- Drainage and septic is one licensed trade, so a septic pump-out operator who is not a drainlayer cannot take DS-03. Split it if that
  turns out to keep pump-outs from being done.
- "Not sure" is the default on the off-menu form, so an owner who does not choose goes to a person rather than to a guess.
- The founder's NZ$400 aerated-service reference was kept as the payout (owner NZ$470), off until a local confirms it.

**Not done:** the public sign-up form (`hostfix-landing/lovable/join`) is a separate app and is not in this repository; it uses the same keys,
so it only needs the ten new choices added. The outreach PDFs are not regenerated. No hourly rates for the new trades.

---

## 2026-11-23 (second entry) — A tiered fee (15% to NZ$1,000, 3% above), and work over NZ$1,000 paid by a 50% deposit from the owner's bank

(Approved by Joe on 23 Nov 2026, NZ time. Replaces "charged in full on approval" in the first 2026-11-23 entry, point 3. Migration
`supabase/migrations/20261202000000_tiered_fee_bank_deposits.sql`, which only adds. Tests, every amount worked by hand:
`tests/unit/tier-and-deposits.test.ts` (new), `tests/unit/holds-and-own-clients.test.ts` (the guarantee example redone with the tier and a
card deposit), `tests/unit/legal.test.ts`, `tests/unit/messages.test.ts`, `tests/unit/content.test.ts`.) **The tradie agreement and owner terms
were edited in place, still dated 23 November 2026, with no version bump**: nothing is in production yet and no tradie has agreed to the
earlier text, so nobody needs to agree again.
Stripe's documentation read for this (23 Nov 2026): docs.stripe.com/payments/nz-bank-account, /nz-bank-account/set-up-payment, the
Checkout Sessions and PaymentIntents API reference. NZ BECS Direct Debit: NZ accounts only, NZD only, minimum NZ$0.50; a Direct Debit
Authority (the mandate) is collected and shown by Checkout or the Payment Element; saved with a SetupIntent (`SetupIntent.mandate`); later
debits are a PaymentIntent with the customer, the saved payment method, `confirm` and `off_session`; "processing" until it settles (T+2
business days after submission, cut-off 18:20 Auckland, so usually 3-4 working days from the owner's yes), then "succeeded", or
"requires_payment_method" with `last_payment_error` (insufficient_funds, no_account, debit_not_authorized, refer_to_customer); no manual
capture; refunds within 90 days take 3-5 business days; disputes up to 9 months, for the full amount (`charge.dispute.created`); Stripe
emails the mandate confirmation and a notice before each debit; **default limits NZ$10,000 a debit and NZ$10,000 a week**, raised by
Stripe support.

**1. The tiered fee** (`tieredFee`, `tierRelief` in `src/lib/jobs/pricing.ts`; `recalcTotals` in `src/lib/jobs/store.ts`). 15% on the first
NZ$1,000 of a job's price, 3% on the part above. Market columns like the guarantee: `markets.tier_threshold_cents` (100000) and
`above_tier_fee_bps` (300); `TIER_THRESHOLD_CENTS`, `ABOVE_TIER_FEE_BPS` are the starting values. They are not editable on More > Markets
yet (a change is a fee change, which needs the 30 days' notice to tradies; ask a developer).
- The "price" is every active line except parts (and the "parts bought before the job was cancelled" line, which has no fee): menu price,
  surcharges, call-out, quotes, hourly. Parts keep their own 3% and are left out.
- How: each line is still priced as it always was (the menu payout, a surcharge less 15%, a quote less 15%). When the price is over the line,
  `recalcTotals` works out what the lines keep, the tiered fee on the price, and gives the tradie the difference: `jobs.tier_relief_cents`,
  included in `tradie_total_cents`, so payouts, refunds and the guarantee all use it with no other change. Never negative.
- Own-client pairs: 5% below the line, 3% above it (`tieredFee` with the job's own fee).
- Worked: NZ$15,000 of work: 15% x 1,000 = 150 + 3% x 14,000 = 420: HostFix 570, tradie 14,430. PL-01 + 6.25 hours at NZ$160: price 122500,
  lines keep 3500 + 15000 = 18500, tiered fee 15000 + 675 = 15675, the tradie gets 2825 more. PL-01 + a NZ$1,500 quote: tradie
  19000 + 127500 + 8825 = 155325 (172500 - 17175). PL-01 + NZ$3,000 + NZ$150 of parts: 19000 + 255000 + 14550 + 26825 = 315375.
- Shown: the tradie's job page (a line "Fee only 3% above NZ$1,000 of the price", and "The HostFix fee is 15% of the first NZ$1,000 of the
  job's price, 3% of the rest (on this job so far ...)"), the offer page (/o), the staff job page ("We keep"), the tradie's Pay page (each
  job's price and fee), and the quote form's hints ("you keep 85% ... and 97% of any part of the job's price above NZ$1,000").

**2. Work over NZ$1,000: a 50% deposit, from the bank by default** (`answerQuote`, `depositOutcome` in `src/lib/jobs/work.ts`; `chargeJob`,
`jobDebitOutcome` in `src/lib/billing/settle.ts`; `src/lib/billing/debits.ts`; `startBankSetup`, `debitBank`, `debitStatus` in the gateways).
- **Which work.** A quote whose approval would take the job's total (everything on it now, plus the quote) over NZ$1,000
  (`DEPOSIT_ABOVE_CENTS`) is marked `quotes.deposit` and always waits for the owner, even inside their limit (the old rule only caught work
  the tradie priced themselves over NZ$1,000; 6.25 hours on PL-01 now counts). Parts never ask for a deposit.
- **How much.** `depositFor`: half of the approved amount the card hold does not already cover (the hold less what is on the job now), an odd
  cent in the deposit. NZ$1,500 on PL-01: 75000. The other half is not a separate number: at Job done the rest of the job (hold first,
  then everything not yet paid) is taken the same way as the deposit.
- **The owner's bank account** (`/app/billing/bank`, Billing > "Bank account for big work"). Added once on Stripe's Checkout page in setup
  mode (`allowed_payment_method_types: ["nz_bank_account"]`, which shows the Direct Debit terms and takes the mandate), read back on return
  (`/app/billing/bank/return`) and from `checkout.session.completed` (`hostfix_purpose = bank_setup`), saved on `owner_billing.bank_*`.
  Saving one replaces the last.
- **Approving, by bank** (the default when one is saved; the approval screen shows it first, "no card fees"): the debit is made at once
  (key `hostfix-quote-<quote>-deposit-<try>`) and is "processing". The quote stays pending, the job stays "awaiting approval" (Job done is
  refused), the tradie is texted "approved, deposit clearing (usually 3-4 working days). Don't start yet." and the owner's page says it is
  clearing. Cleared (`payment_intent.succeeded`, or the timer asking every hour, `checkDebits`): the quote is approved in the owner's name
  and the tradie texted "deposit cleared, go ahead with the approved work". With no bank saved, the main button is "Add your bank account
  to pay"; choosing the bank without one is refused with "Add your bank account first, or pay the deposit by card instead."
- **Approving, by card** ("Urgent? Pay NZ$750 by card instead"): charged at once on the saved card; approved as soon as it goes through.
- **A deposit that fails or comes back**: the quote stays unapproved, the owner is texted (bank: "the NZ$750 deposit from your bank didn't go
  through, so the work isn't approved") and can approve again by bank or card (a new key), the tradie is texted "don't start", and the queue
  has "Deposit for big work did not go through" (`deposit_failed`). A deposit that clears after the job was cancelled or the quote
  withdrawn is refunded by the timer (`refundDuePrepayments`), not approved. A deposit debit Stripe reverses later comes as a chargeback
  (`charge.dispute.created` now also finds deposits and second payments).
- **At Job done** (`openSettlement`, `chargeJob`): `payments.method` is "bank" when the job has a cleared bank deposit. The hold is taken
  first, then the rest is debited (`hostfix-job-<job>-debit-<try>`), "processing" until it clears; the owner gets the usual Job done text then.
  By card, as before. Cleared: as a card charge going through (the part of the payout that waited can go). **Failed**: the owner owes it,
  `cardProblem` blocks their new jobs ("unpaid"), the queue has "Card payment failed" and "Owner owes us for a job", the owner is texted, the
  tradie's share above the guarantee keeps waiting, and it is not tried again by itself (a failed debit can cost the owner a bank fee): the
  next try (a new card saved, or "Try the card again now") is on the card. A debit whose answer is unknown (a timeout) keeps its key and is
  asked again a minute later.
- **The tradie's pay**: the NZ$1,000 guarantee works as now. Worked: NZ$1,500 on PL-01 by bank: at payout time 22500 + 75000 is collected,
  75000 is not, inside the guarantee, so all 155325 goes at the usual time. NZ$3,000 on PL-01 with the second debit failing: not collected
  150000, over the guarantee 50000, waits 50000 x 300825 / 322500 = 46639.5, so 46640; 254185 at the usual time, 46640 once paid.
- The demo gateway (a debit clears 72 hours later on the app's clock; the pretend account `demo_bank_fails` fails then; a pretend bank page)
  and `e2e/fake-stripe.mjs` (`allowed_payment_method_types[0]=nz_bank_account` gives "processing"; looked up again it has succeeded, or
  failed with insufficient_funds for a payment method ending "fails") behave the same.

**3. Words.** Tradie agreement (sections 5, 6 and 10) and owner terms (sections 2, 3 and 6), edited in place; both landing pages
(`{{tier_threshold}}`, `{{above_tier_fee}}` are new placeholders); `docs/outreach/hostfix-for-tradies-full.html` (the short one does not
state the fee or big quotes); RUNBOOK (the new queue item); SETUP.md (switch on NZ BECS Direct Debit, the two `payment_intent.*` webhook
events); `docs/STRIPE-TEST-CHECKLIST.md` B10. New texts, each under 160 GSM-7 characters with the STOP line: `depositClearing`,
`depositCleared`, `depositFailedTradie`, `depositFailedOwner`, `debitFailedOwner`; `quoteCannotStart`, `quotePaymentFailed` and
`quoteRefunded` now say "deposit".

**Decided while building, to confirm with Joe:**
- The tier is applied to the job as a whole, after the lines: the lines keep their own shares and the tradie gets the difference as one
  amount (so a menu job's own payout, which is not exactly 15%, still counts below the line). Above the line the fee is exactly 15% of
  NZ$1,000 + 3% of the rest, never more than the lines kept.
- "Over NZ$1,000" for the deposit means the job's whole total including parts already on it; the deposit is only on the quote.
- The deposit is held as "not yet approved" while it clears: the quote stays pending until the money is there, so a failed deposit needs no
  undoing. The owner cannot decline a quote whose deposit is clearing (they are asked to ring us).
- The second half is "the rest of the job", taken the way the deposit was: if anything else was added (parts), it goes in the same debit.
- The guarantee reads "as now": a job whose uncollected part is under NZ$1,000 (NZ$1,500 on PL-01) pays the tradie in full at the usual time
  even while the second debit is clearing. Only the part above NZ$1,000 waits for the debit.
- A failed bank debit is not retried automatically, and the next try is on the card.
- The tier threshold and rate are market columns but not editable on More > Markets (a fee change needs the 30 days' notice).
- Staff approving for the owner use the owner's bank if saved, otherwise the card.

**Not done:** the Payment Element is not used (Stripe's hosted page is, as for cards); the PDF and PNG copies of the outreach pages are not
regenerated; the public sign-up form (`hostfix-landing/lovable/join`) still has the older agreement text; `mandate.updated` (an owner cancelling
the authority at their bank) is not listed for: the next debit simply fails and is handled as above. Run B10 of the Stripe checklist in the
sandbox, and ask Stripe to raise the NZ$10,000 limits, before launch.

---

## 2026-11-23 — A hold on the card at booking, pattern flags, the payout guarantee capped at NZ$1,000, simpler parts, 5% for own clients, one in-app rule

(Approved by Joe on 23 Nov 2026, NZ time. Migration `supabase/migrations/20261201000000_holds_parts_own_clients.sql`, which only adds,
and moves a market still on NZ$30 small parts to NZ$20. The tradie agreement is now version "23 November 2026", so every tradie agrees again
in the app before their next offer: fine before launch. Tests, every amount worked by hand: `tests/unit/holds-and-own-clients.test.ts`,
`tests/unit/parts.test.ts`, `tests/unit/stripe-sandbox.test.ts` (the hold calls against a stand-in Stripe), `tests/unit/legal.test.ts`.)
Stripe's documentation read for this: docs.stripe.com/payments/place-a-hold-on-a-payment-method (23 Nov 2026). Holds last about 7 days, a Visa
payment the merchant starts 4 days 18 hours; `capture_before` is on the charge (`payment_method_details.card.capture_before`); a capture can take
less than the hold (`amount_to_capture`) and lets the rest go, never more, and only once; cancelling an uncaptured PaymentIntent costs nothing (our
sandbox, 22 Nov: hold then cancel made no balance transaction, and a partial capture's fee was only on the amount captured).

**1. A hold on the owner's card when a job goes out** (`src/lib/billing/card-holds.ts`, `sendOut` in `src/lib/jobs/create.ts`). This is Open
spec 5 below, built at send-out rather than at accept.
- Before a job is offered to anyone, a manual-capture, off-session hold on the saved card for the job's known price: the menu price with GST and
  any surcharge known then; for an off-menu job the call-out. PL-03: 23500. PL-01 urgent: 22500 + 5000 = 27500. Off-menu: 22500. A surcharge a
  membership covers is not held (the owner pays 0 for it). Claimed first (`card_holds`, `placing`), asked for with the key
  `hostfix-job-<job>-hold-<seq>`, then written down. With card payments not set up for the country, the job goes out with no hold, as before.
- **A declined hold is a card problem** (`card_hold = 'declined'`, `cardProblemWords("declined")`). The owner logging it is refused with the words
  and the job is recorded as cancelled at no cost ("The owner's card declined the hold, so the job was not sent"); anyone else's report waits, the
  owner is texted ("your card declined"), the team sees "Owner's card needs updating", and the timer tries again only once a new card is saved
  (`releaseCardHolds`). An unclear answer from Stripe (a timeout, a server error) leaves the job waiting; the timer asks again with the same key.
- **Settlement** (`chargeJob`): the charge is taken from the hold, up to the held amount (`hostfix-hold-<hold>-capture`). Anything beyond it
  (approved parts or work, a surcharge that grew) is a second, separate off-session charge as before (`hostfix-job-<job>-charge-<try>`).
  `payments.payment_intent_id`/`charge_id` are the first payment; `extra_payment_intent_id`/`extra_charge_id` the second; `hold_captured_cents`
  what came from the hold. Refunds come off the first payment until it is used up, then the second (`refundAcross`). A hold that ran out is skipped
  and the whole amount charged the usual way. Worked: PL-03 plus a NZ$45 part: 23500 captured, 4500 charged beyond it, 28000 in all. Urgent PL-01
  reached late: held 27500, captured 22500, the rest let go.
- **Keeping it alive** (`keepHoldsAlive`, every timer run). A hold running out within 12 hours (`HOLD_REFRESH_HOURS`) on an open job is replaced
  by a fresh one, then let go. A visit further away than a fresh hold would last (from 102 hours: 114 - 12) has its hold let go and placed again a
  day before the visit (`jobs.hold_due_at`, `HOLD_LEAD_HOURS`). When Stripe does not say when a hold runs out, 4 days 18 hours is assumed. A
  renewal the card declines leaves the job booked: "Owner's card declined renewing a hold" in the queue, the owner texted once, retried only after a
  new card.
- **Cancelling** (`cancelJob`). Before the tradie taps Arrived, even after On my way: free, the hold is let go (`cancelDueHolds`), nothing charged,
  the tradie bears their travel (tradie agreement section 6 says so plainly). After Arrived the owner can now cancel in the app (it used to need our
  team): the call-out is charged instead of the job, never more than the job, with any urgent or after-hours line kept as for "could not get in"
  (`cancelledOnSiteLines`), taken from the hold, and the tradie paid their share as for a call-out. PL-03 cancelled after Arrived: owner 22500,
  tradie 19000. Our team cancelling after Arrived chooses: the call-out (ticked by default) or no charge (to charge only parts already bought).
- The demo gateway (a declining card declines the hold; holds last 114 hours on the app's clock) and `e2e/fake-stripe.mjs` (`/v1/payment_intents`,
  `/capture`, `/cancel`, never capturing more than held) behave the same.

**2. Pattern flags** (`src/lib/ops/patterns.ts`): to the queue, never a removal, never counted as a decline, neutral words. (a) The same tradie and
owner with `PATTERN_PAIR_JOBS` (2) or more jobs in `PATTERN_DAYS` (90) that the tradie accepted and that ended without Job done (cancelled after On
my way or after Arrived, or a no-show): "Worth a look: the same tradie and owner". (b) A tradie with `PATTERN_TRADIE_CANCELS` (3) or more accepted
jobs in 90 days cancelled after On my way: "Worth a look: cancelled after On my way". Checked on each such cancel and each no-show. The tradie
agreement (section 8) and RUNBOOK say what happens.

**3. The payout guarantee, capped at NZ$1,000 a job** (`payoutWaits` in `pricing.ts`, `releasePayout` and `releaseDueRests` in `settle.ts`,
`markets.payout_guarantee_cents`, 100000, More > Markets; `PAYOUT_GUARANTEE_CENTS` is the starting value). Read as: HostFix pays the tradie ahead
of the card for up to NZ$1,000 of the job's price that has not been collected. Above it, the tradie's share of the uncollected amount, in the
job's own proportion, waits (`payouts.waits_cents`, worked out once on the payout's first try) and goes as a second transfer once the card pays
(`hostfix-job-<job>-payout-rest`). Worked: PL-01 plus 6.25 hours at NZ$160 (100000) plus NZ$150 of parts: owner 137500, tradie 19000 + 85000 +
14550 = 118550; the 22500 hold taken, the 115000 beyond it declined; not collected 115000, over NZ$1,000 15000; waits 15000 x 118550 / 137500 =
12932.7, so 12933; sent at the usual time 105617; the rest when a new card pays. Jobs up to NZ$1,000 pay exactly as before.
- **(Replaced the same day by the second 2026-11-23 entry: a 50% deposit, by bank or card, instead of the full amount.)**
  **Work a tradie prices themselves over NZ$1,000** (the "over NZ$1,000, their own price" path) always waits for the owner, even inside their
  limit, and is charged in full when they approve it (`answerQuote` in `work.ts`, `job_prepayments`, key `hostfix-quote-<quote>-prepay-<try>`).
  Declined: the quote stays unapproved, the owner is told to update the card, the tradie is texted the work can't start yet. `decideQuote` refuses
  to approve one that has not been paid. At Job done the paid amount is not charged again; if the work does not go ahead (the job is cancelled, or
  the quote's lines come off the job) it is refunded in full by the timer (`refundDuePrepayments`). Worked: a NZ$1,500 quote on PL-01: 150000
  charged on approval, 22500 from the hold at Job done; the tradie's 19000 + 127500 = 146500 goes tied to the quote's charge.

**4. Parts, simplified** (`src/lib/jobs/parts.ts`; replaces the 2026-11-20 rule for parts added from today; parts added before keep their terms,
which still work: list parts, receipt parts, "receipt to follow", the receipt checks).
- Each part: its name, how many, and the tradie's own price for one including GST (their cost plus their usual markup), `kind = 'priced'`. The
  owner pays it; the tradie gets it less 3% (`PART_FEE_BPS`, the same 3% as `LIST_PART_FEE_BPS`); HostFix keeps the 3%. No receipt, no +20/+17%.
  NZ$45: owner 4500, tradie 4365.
- The price list stays as quick picks (`PartPicker`): picking one fills in its name and price, both editable. Picked and priced over 1.5 times the
  list price (`PART_PRICE_FLAG_MULTIPLE`): "Worth a look: a part priced over the list" in the queue, nothing held (4712 against 3141 is; 4711 is not).
- Small parts in the price: NZ$20 (`parts_included_cents` 2000, was 3000), at or under it refused, on price times quantity. So a single NZ$13 bulb
  from the list is now a small part (judgement call, below). The NZ$150 ask-first limit is unchanged.
- **Spot checks.** Staff press "Request the receipt (spot check)" on any part on the job page (`requestReceipt`): the tradie is texted neutrally,
  the payout is held (`holds.ts`, `receipt_status = 'requested'`), and 7 days without it refunds the part to the owner out of the held payout (the
  existing `refundMissingReceipts`). A receipt sent releases it, unless it is dated over 90 days before the job or the same file is on another
  job's part (still meaningful, so kept); "amount over the receipt" and "over-used receipt total" apply only to parts from before today.
- Owner words (`partsWords`): "Small parts up to NZ$20 are in the price. Other parts are charged at the tradie's price, including GST, and above
  NZ$150 of parts on a job you say yes first." Never "retail" or "at cost".

**5. Own clients at 5%** (`src/lib/clients/own-clients.ts`, `/i/<token>`, `src/app/actions/clients.ts`, `OwnClients.tsx`). The rate belongs to a
tradie + property pair (`own_client_pairs`), made by an invite link from either side (`client_invites`; opening the link changes nothing, the button
does): a tradie invites a client from their profile, the owner signs up or in and picks the property; or an owner uses "Bring your own tradie" on a
property page, the tradie gets a one-tap link, signs up through the normal application and approval, signs in and presses the button. **The
guard:** no pair if HostFix already offered that tradie a job, or they did one, at that place, matched by normalised address (`addressKey`) or a map
pin within 25 m, never by account (an own-client offer, `offers.own_client`, does not count). Jobs between the pair take `OWN_CLIENT_FEE_BPS` (500),
set on the job when that tradie accepts (`jobs.platform_fee_bps`, `applyOwnClientFee`) on everything the 15% applies to: menu share, surcharges,
call-out, quotes, hourly. The paired tradie is first choice for that property in their trades (the market's first choice moves to the backup stage
there) and is offered the job at the 5% payout. Every other tradie and trade there stays 15%. Worked: PL-03: tradie 23500 - 1175 = 22325 (not
20000). PL-01 urgent: owner 27500, tradie 21375 + 4750 = 26125. 2 hours at NZ$160: tradie 32000 - 1600 = 30400.

**6. The 12-month no-direct-dealing rule and the NZ$250 buyout are gone** (`DIRECT_DEALING_MONTHS`, `DIRECT_RELEASE_CENTS`, tradie agreement
section 10). One rule instead: a job booked in the app is finished and paid through the app; finishing an app job outside it can lead to removal
from the network, which a person decides. Owners HostFix introduced stay at 15% for jobs through the app, with no time limit. Nothing was ever
built for the buyout, so nothing else is removed.

**7. Words.** Tradie agreement "23 November 2026": sections 5 (quotes over NZ$1,000, parts), 6 (the hold, cancelling and travel, the NZ$1,000
guarantee), 8 (pattern flags), 10 (own clients at 5%, the one rule). Owner terms (sections 1, 2, 7, 9: the hold at booking, "You're only charged
once it's fixed", cancelling, quotes over NZ$1,000, parts by the tradie with approval above NZ$150), privacy (invite contact details), both landing
pages, `docs/outreach/hostfix-for-tradies*.html`, RUNBOOK, the Stripe test checklist (B2a). The booking screen: "We hold NZ$235 on your card now.
You're only charged once it's fixed." Every new text fits 160 GSM-7 characters with the STOP line (`tests/unit/messages.test.ts`).

**Decided while building, to confirm with Joe:**
- The hold goes on when a job is sent out (before any offer), as decided, not when a tradie accepts (Open spec 5's wording).
- An owner whose card declines the hold while logging a job sees the job as cancelled ("not sent") in their list; nothing is charged.
- A hold renewal the card declines does not stop a booked job; the team rings the owner. Stopping the job would leave a tradie on the way unpaid.
- "Owner cancels after Arrived" charges the call-out plus any urgent or after-hours line, the same as "could not get in".
- The guarantee is a cap on what HostFix fronts per job (up to NZ$1,000 of uncollected price), not "the first NZ$1,000 of the price is
  guaranteed and the rest waits even if the hold paid it". With a hold in place it only bites when more than NZ$1,000 beyond the hold fails.
- A payout bigger than either payment (for example PL-03 plus a part: 24365 against 23500 and 4500) is sent from HostFix's own Stripe balance,
  because one transfer can be tied to one charge. Keep the NZ$500 to NZ$1,000 float (2026-11-21); the existing "Top up" item covers a low balance.
- Work a tradie prices over NZ$1,000 always asks the owner, even inside a higher property limit, so the charge happens on a press.
- A refund through "Something's wrong" refunds the job's charge only; a quote paid on approval is refunded automatically if its work does not go
  ahead, and otherwise by hand in Stripe.
- Small parts: price times quantity at or under NZ$20 is refused, list picks included (a single NZ$13 GU10 is now in the job price; two are not).
- A receipt can be requested at any time; once the tradie has been paid there is nothing to hold, and a refund after 7 days comes out of HostFix.
- The 5% covers the call-out too (it is part of what the 15% applies to). The paired tradie is first choice for invites from either side.
- An invited tradie applies through the normal tradie form and approval, then opens the link again and presses the button; an invited owner signs
  up, adds the property, then opens the link again. Nothing is matched automatically by phone number.

**Not done:** the PDF and PNG copies of the outreach pages (`docs/outreach/*.pdf`, `*.png`) were not regenerated; `docs/outreach/for-qianyi.html`
is a letter about the old 12-month wording and was left as it was sent. The public sign-up form (`hostfix-landing/lovable/join`, the 21 Nov
agreement text) needs the new agreement sections mirrored. The payments copy of the site in the browser tests only runs the deposit journey, so
the stand-in Stripe's hold endpoints are checked by `tests/unit/stripe-sandbox.test.ts`, not a browser test. Run section B2a of
`docs/STRIPE-TEST-CHECKLIST.md` in the sandbox before launch.

---

## 2026-11-21 — A payout Stripe refuses for any other reason is retried with a new key

(Migration `supabase/migrations/20261130000000_payout_refusals.sql`. Tests: `tests/unit/stripe-sandbox.test.ts`, "a payout Stripe refuses for another reason".)
A failed payout (other than the platform balance) is tried three times, ten minutes apart (`MAX_PAYOUT_ATTEMPTS`), but every
try used the same idempotency key, and Stripe replays a saved error for the same key for at least 24 hours, so tries 2 and 3
could never work. Stripe's documentation (docs.stripe.com/api/idempotent_requests, docs.stripe.com/error-low-level, read
19 Nov 2026): a new key is only safe once the first request has definitely failed; after a timeout, a dropped connection, a
`409` or a `500` the outcome is unknown and the same key must be used, or the tradie could be paid twice. Now:
- Stripe's definite "no" (any `4xx` except `409`, rate limits and an idempotency mismatch) is `TransferRefused`
  (`src/lib/payments/gateway.ts`, `stripe-gateway.ts`). It adds one to `payouts.refusals` in the same database step that records
  the failure, and the next try (ten minutes on, or the dispatcher's **Retry**) uses the next key: `-w1`, `-w2`, ... counting
  balance waits and refusals together (`payoutKey` in `src/lib/billing/settle.ts`).
- Anything else keeps the key it had, so a transfer that did go through is handed back by Stripe, never sent again. The same
  goes for a server that stops mid-call: the refusal was never saved, so the key does not move.
- Still three tries before it is marked failed and goes to the queue; the amount and charge of every try stay the same.

---

## 2026-11-21 — What the first Stripe sandbox run found: the website question, a refund before the payout, paying ahead with no balance

(Migration `supabase/migrations/20261129000000_platform_balance.sql`. Tests: `tests/unit/stripe-sandbox.test.ts`, worked by hand.)
The first run of `src/lib/payments/stripe-gateway.ts` against a real Stripe sandbox (NZ platform, test mode) found three things.

**1. A tradie's bank details page asked for a business website** (`createPayoutAccount`, `payoutAccountProfile`). A new
Express account (`controller` properties, `transfers` requested) had `business_profile.url`, `business_type`,
`external_account` and `tos_acceptance` due. Most sole-trader tradies have no website. What Stripe's documentation allows
(read 21 Nov 2026): the platform "can prefill any information" on the account when creating it (docs.stripe.com/api/accounts/create,
docs.stripe.com/connect/express-accounts); "If the account doesn't have a URL, prefill its business_profile.product_description"
(Stripe may still ask for both, depending on the account); `business_type`, `company`, `individual` and `external_account`
can only be set by the platform **before the first onboarding link** on an account where Stripe collects the details;
`tos_acceptance` can only be set where the **platform** collects them, so it is never sent; a platform may set
`business_profile.mcc` on accounts it controls, and Stripe checks it against the business like other identity details
(docs.stripe.com/connect/setting-mcc). Stripe's page shows prefilled details for the account holder to confirm. So the
account is now created with:
- `business_profile.product_description`, from the tradie's trades: "Plumbing, electrical and handyman maintenance and repairs
  for holiday homes, booked through HostFix." (only Stripe sees it);
- `business_profile.mcc` where one plainly fits the first trade that has one: 1711 Heating, Plumbing, A/C (plumber, gasfitter,
  heat pump), 1731 Electrical Services (electrician), 1799 Special Trade Services (handyman). Others are left for Stripe;
- `business_type: "individual"`. The app does not ask whether a tradie trades as a company, and most are sole traders.
  **Not confirmed yet: whether a tradie with a company can change it on Stripe's page.** It is a step in
  `docs/STRIPE-TEST-CHECKLIST.md` (B1). If they cannot, the app must ask before creating the account.
Accounts made before this keep what they had (the account is created once per tradie).

**2. A refund before the payout broke the payout** (`releasePayout` in `src/lib/billing/settle.ts`, `charge.refunded` in
`src/lib/payments/product-events.ts`). Charged NZ$235, NZ$50 refunded, then a NZ$200 transfer tied to the charge
(`source_transaction`) was refused: "must not exceed the source amount of $185.00" (Stripe: the transfers tied to a charge may
not add up to more than the charge). A refund on the job page already cut the unsent payout by the tradie's share
(`refundSplit`): PL-03, refund 5000: 5000 x 20000 / 23500 = 4255, payout 20000 - 4255 = 15745, under 23500 - 5000 = 18500 (now
proven by a test). The sandbox refund was made **in Stripe**, which left the payout alone for a person to sort out. Now:
- a refund made in Stripe also cuts a payout that has not gone by the tradie's share, the same sum as on the job page, in
  the same database step as recording the refund, once per refund. A payout already sent is still left for a person;
- a payout is only tied to its charge when it is no more than what is left of the charge after refunds. Anything bigger
  (an old missed-promise credit came off the charge, not the payout) is sent from HostFix's own balance instead.

**3. Paying a tradie ahead of a failed card needs available balance** (`releasePayout`, `PlatformBalanceTooLow` in
`src/lib/payments/gateway.ts`). NZ card money sits "pending" for days; the sandbox's available balance was negative while
pending was positive. A transfer tied to a successful charge works off the charge even while it is pending. A tradie paid
ahead (no successful charge, so nothing to tie it to) needs **available** balance, and Stripe refuses it with
`balance_insufficient` otherwise. Now that refusal:
- marks the payout `waiting` (never `failed`), does not count as one of the three tries, and it is tried again on every
  timer run (each minute);
- uses a new idempotency key for the next try (`-w1`, `-w2`, ...): nothing was sent, and Stripe replays a saved error for the
  same key for 24 hours, so the same key would fail for a day;
- puts **Top up the Stripe balance** in the queue (`platform_balance`), once per job: "Top up the HostFix Stripe balance to pay
  <tradie>: NZ$200 for job N is waiting ...". It closes by itself when the tradie is paid. A card that goes through while the
  payout waits lets it go from the charge instead.
- **Keep a float of NZ$500 to NZ$1,000** in the Stripe balance (Stripe: Settings > Payouts > Minimum balance). In `RUNBOOK.md`
  and `SETUP.md`. Stripe's top-ups (adding money from a bank) are in private preview in New Zealand, so the minimum balance is
  the dependable way to build the float.

**Not changed:** other payout failures still reuse one idempotency key across their three tries. A definite Stripe error under
that key is replayed for 24 hours, so those retries (ten minutes apart) cannot succeed until the dispatcher's "Try paying the
tradie again" after a day. Worth a look when the payouts are next touched.

**Open item, not done now: Stripe's Accounts v2.** The Stripe library printed "We recommend building your integration using
Accounts v2", and Stripe's Express page now tells new platforms to use Accounts v2. HostFix uses the v1 Accounts API with
`controller` properties, which Stripe still supports. Moving is a change to how every tradie account is made and read
(`createPayoutAccount`, `payoutAccountStatus`, the `account.updated` handling) and needs its own sandbox run. Decide before
launch whether to move first or after; see Open specs, item 6.

---

## 2026-11-20 — Quotes that can't be a free exit, fixed hourly rates, the call-out credit, STOP, shorter texts, app notifications

(The third entry for 20 November. Migration `supabase/migrations/20261128000000_quotes_texts_push.sql`. The tradie
agreement is now version "21 November 2026", so every tradie agrees again before their next offer: fine before launch.)

**1. "Needs a quote" is not a free exit on menu jobs** (`submitQuote` in `src/lib/jobs/work.ts`, `src/lib/jobs/not-described.ts`).

- On a menu job a quote covers work **beyond** the job described. The menu line stays: the tradie still does the
  described job at the menu price. (In the code it always did; the tradie agreement's old "This needs a quote... you
  are paid the call-out" described something that did not exist, and is gone.)
- **Not the job described** (menu jobs only, once per job): at least one photo, a one-line reason (5 to 160
  characters) and a quote. The menu line is voided and a call-out line (the market's diagnosis fee and payout) goes
  on. The quote always waits for the owner. The owner sees the reason and photos with the quote, and a button
  **This was the job I described** until `not_described_hours` (24, a market setting) after the tap.
- The call-out is paid when the owner approves the quote, or when they have not objected by then (the timer:
  `settleNotDescribed`). Until then the tradie's payout is `held` (`not_described` in `billing/holds.ts`) **and the
  owner is not charged** (`chargeJob` skips it). The owner's objection puts "Owner says it was the job described"
  in the queue: one tap **Pay call-out** or **No call-out** (no call-out: the line is voided, the pending charge
  shrinks or goes, the held payout shrinks or is cancelled; the tradie is texted either way).
- The tradie can leave while the owner has not answered: the pending quote is withdrawn and the job finishes as
  call-out only. Off-menu (look-and-price) jobs are unchanged.
- Worked by hand (`tests/unit/quotes-texts-push.test.ts`): PL-03 (owner 23500, tradie 20000), not described, 2 hours
  at NZ$160. Approved: owner 22500 + 32000 = 54500, tradie 19000 + 27200 = 46200. Declined, no objection: 22500 and
  19000 after 24 hours. Objection, No call-out: 0 and 0.

**2. Quote rate** (`src/lib/tradies/quote-rate.ts`). Per tradie: of the menu jobs they accepted and arrived at, the
share with a quote for work (not parts alone, not withdrawn) or "not the job described", over their last 20, counted
from 10. Declines never count (only jobs they took). Flagged for a conversation ("Tradie quotes a lot of menu jobs" in
the queue, after their next quote) when over 25% (`QUOTE_RATE_FLOOR`) and over 2x (`QUOTE_RATE_MULTIPLE`) the market
average (the average rate of the market's tradies with 10 or more such jobs). Shown on the admin tradie page with the
average. Nothing changes on their account.

**3. Fixed hourly rates for extra work up to NZ$1,000** (`src/lib/jobs/rates.ts`, `hourlyLabour` in `pricing.ts`). *(The four defaults
were confirmed on 24 Nov 2026, second entry, with Queenstown sources; every other trade is priced the tradie's own way.)*
Per market and trade, what the owner pays an hour, GST included, edited on the admin Markets screen (`trade_rates`;
a trade with no row uses the default). **Defaults, NOT finally confirmed by the founder, to confirm before launch**
(also on the setup checklist): plumber NZ$160, electrician NZ$160, gasfitter NZ$170, handyman NZ$110. Other trades have
no rate yet: the tradie prices those their own way. Work up to NZ$1,000 (`HOURLY_LIMIT_CENTS`) is quoted in quarter
hours (0.25 to 40); labour = hours x rate, the 15% fee off it as on every quote; the tradie's own price is refused
at or under NZ$1,000 and hours that come to more than NZ$1,000 are refused. Over NZ$1,000 the tradie prices it their
own way. Quotes keep `hours` and `rate_cents`; the admin tradie page shows average hours per job type (the menu job,
or the trade for off-menu) against everyone else in the market. Admin only.

**4. The NZ$225 call-out credit** (`quoteAmounts` in `pricing.ts`). On an off-menu job, the first quote that goes
ahead (the owner's yes, or inside their limit) carries a "Call-out credit" line: the call-out comes off the quoted
work for both sides in proportion, so the tradie keeps the diagnosis payout plus 85% of (quote - credit). Worked:
a NZ$500 quote: owner 22500 + 50000 - 22500 = 50000 (NZ$500 in all); tradie 19000 + (27500 - 4125) = 42375; HostFix
7625. A 3.75-hour quote (60000): owner 60000, tradie 19000 + 31875 = 50875. The owner's limit is checked on what
they pay more (quote - credit). If the owner declines, the credit goes with the quote and the NZ$225 stands.

**5. Return visits.** The quote screen and the tradie agreement: "If you need to come back, include the extra visit
in your quote." There is never a second call-out on a job (only one call-out line can exist).

**6. Tradie agreement section 10** now says the rule decided on 19 November (entry below): an owner HostFix
introduced may not be dealt with directly for 12 months from the first job (`DIRECT_DEALING_MONTHS`); before then a
NZ$250-per-property release paid by the tradie (`DIRECT_RELEASE_CENTS`); after that they may go direct; jobs that
still come through HostFix stay at the normal fee. **Not enforced by the app**: no release payment is built.
`TRADIE_AGREEMENT_VERSION` bumped to "21 November 2026".

**7. STOP** (`enqueue` in `src/lib/notify/outbox.ts`, `src/lib/notify/inbound.ts`). Every job offer, and the first
text a number ever gets from us, ends "Reply STOP to opt out". A reply of STOP, STOPALL, UNSUBSCRIBE, CANCEL, END
or QUIT from any number (not only tradies) records it in `sms_opt_outs`; nothing is texted to it again except
sign-in codes, until it replies START (or UNSTOP). An offer to an opted-out tradie goes by app notification, else
email, and the team is told once ("Tradie stopped our texts"). PAUSE still pauses a tradie's offers (STOP used to).

**8. Shorter texts, more email.** Every text fits one 160-character GSM-7 message with long but realistic values
**and** the STOP line added; `tests/unit/messages.test.ts` renders each with the longest menu names, a 40-character
business name, a four-figure amount, the real link length and the longest window wording. The links were already
the shortest form the app has (`/o/<number>.<12 characters>`, `/j/...`). These go by email instead when the person
has an email address (`EMAIL_INSTEAD`): job done (with photos), job done and to check, payment failed, membership
failed, a problem received, parts charged for a cancelled job, receipts refunded, payout sent, on hold, held for a
check or a receipt, balance owed. Texts stay for offers, job yours, booked and arrival windows, on the way,
arrived, not taken yet, a later time, quotes to approve, sign-in codes and guests' texts. Things that had to go to fit:
an urgent offer no longer says how many minutes it is yours for (the offer page does); jobYours and every other text
never carry the street address (Joe: the address is only on the job page, so it is not left in messages if the job is
cancelled or reassigned; a taken or expired offer page says "This job has gone to another tradie").

**9. App notifications (Web Push)** (`src/lib/notify/push.ts`, `public/sw.js`, `NotificationsPrompt`). The site was
already installable (`src/app/manifest.ts`). Tradies and owners see "Turn on notifications" on their home page once
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` are set (iPhone: Add to Home Screen first, explained).
The library is `web-push` 3.6.7 (its README read November 2026; 4.0.0 was 13 days old and ESM-only, so not used).
Subscriptions are stored per user (`push_subscriptions`, RLS on); a 404 or 410 from the push service removes one.
A tradie with notifications on gets each offer as a notification first; the text is queued for
`offer_push_sms_minutes` (3, a market setting) later and skipped if the offer page has been opened (`offers.opened_at`,
set when the page is viewed: viewing still changes nothing about the job) or the offer has closed. An owner with
notifications on gets their updates as notifications instead of texts. A notification's words are the text's words
with the link removed (never an address or a code); tapping opens the link's page.

**Texts per typical job** (owner logs a normal menu job, the first-choice tradie takes it, no guest):

| | Before | After, nothing turned on | After, both have notifications on |
| --- | --- | --- | --- |
| Tradie | offer, job yours, payout sent (3) | offer, job yours, payout sent (3; payout by email if they have one) | job yours (1; the offer text only if unopened after 3 min) |
| Owner | booked, arrived, job done (3) | booked, arrived (2; job done by email) | none (all by notification or email) |
| Message parts | about 8 (job done and several offers ran to 2 parts) | 5, every one a single part | 1 to 2 |

A guest staying adds 2 texts (booked, on the way), as before.

---

## 2026-11-20 — Tradies paid whatever the card does, chargebacks by fault, guests in the house, hazards, the agreement in the app

(The second entry for 20 November. Migration `supabase/migrations/20261127000000_safety_and_money.sql`.)

**1. A tradie is paid for a finished job even if the owner's card fails.** HostFix carries the bad debt.

- Payouts never wait for the card any more: the old `waiting` status is gone (the migration moves any to
  `scheduled`). A payout is sent at the usual time (completion + `payoutHoldHours`) unless a check, a
  receipt or the owner's "Something's wrong" holds it, as before (`releasePayout`, `src/lib/billing/settle.ts`).
  Paid before the charge went through: the Stripe transfer has no `source_transaction` (it comes from the
  platform balance) and `payments.tradie_paid_ahead_at` is set.
- The failed charge stays `failed` and is what the owner owes. After the fourth try (a day apart, as before)
  an "Owner owes us for a job" item goes into the queue (`owner_owes`). The job and the owner stay there for
  chasing. A new card saved on Billing is tried at the next timer run (`chargeDuePayments` retries a failed
  payment whose owner's card changed after the last try).
- **Before a job is sent out** the owner's saved card is checked (`cardProblem`, `src/lib/owners/service.ts`):
  one on file, not expired (month and year in the market's timezone), and no failed charge unpaid. Nothing is
  charged to check it. An owner logging a job is refused with a link to Billing and the team is told
  (`card_needed`). A job from their team, our team, a guest report that would go straight out, or an old team
  link is held (`jobs.card_hold`, status `awaiting_owner`), the owner is texted a Billing link, staff see
  "Owner's card needs updating", and the timer sends it out within a minute of the card being sorted
  (`releaseCardHolds`). A guest report waiting for the owner's yes is checked when they say yes.
- Words: tradie agreement section 6 and the tradie landing page and Pay page: "Once you finish a job the
  owner approved, you're paid even if their card fails. Chasing is our job." Owner terms section 7.

**2. Chargebacks and direct-debit disputes** (`src/lib/billing/chargebacks.ts`; Stripe's dispute statuses and
`charge.dispute.closed` read from Stripe's API reference, November 2026; the webhook needs
`charge.dispute.closed` added, see SETUP.md).

- `charge.dispute.created` records a chargeback, pauses an unsent payout (as before), and the job page links an
  **evidence pack** (`/admin/jobs/[id]/evidence`, staff only, printable): the job, every tap's time and
  location against the pin, before/after and report photos, the charge line by line, parts with their
  receipts and check status, the owner's confirmation, every text and email, and the history.
- Won (Stripe's `won`, `warning_closed`, `prevented`): the payment goes on. Lost: "Chargeback lost: whose
  fault?" in the queue, and one tap on the job page. **Tradie's fault** (bad work, a no-show): an unsent payout
  is cancelled; a sent one becomes a `tradie_balances` row for what they received (never more than the bank
  took), the tradie is texted, and it is taken from their later payouts, **never more than 50% of any one**
  (floor of half, worked out once on the payout's first try and stored in `payouts.deducted_cents`; oldest
  balance first, `balance_recoveries`). **Not their fault:** HostFix carries it, the payout goes on.
- Tradie agreement section 7 says exactly this, and keeps "must be repaid" for a balance left when a tradie
  leaves. The tradie's Pay page and the admin tradie page show what is owed.

**3. Guests in the house.** When the owner, a manager or a team member logs a job: "Is a guest staying at the
time?" (yes / no / not sure). Yes or not sure: an optional guest first name and mobile. That guest is texted
on accept ("A HostFix tradie, Dave, is coming to fix ... between 9 and 11am. They'll knock first.") and on
"On my way". A guest's own QR report means a guest is there: the reporter's booked text adds "They'll knock
first." and they get the on-the-way text too. "If nobody answers, the tradie may let themselves in" is chosen
at logging: yes by default when no guest, no when a guest is staying or not sure (`defaultMayLetIn`). The
offer and the job screen say: "Guest staying: knock and wait. Don't let yourself in unless nobody answers after
5 minutes and the owner said that's OK." The tradie sees the guest's first name, never the number. Agreement
section 9: entering an occupied property without knocking is a serious breach. Privacy: guest numbers are used
only for that job's texts.

**4. Property hazards.** "Anything a tradie should know to stay safe?" on the property (`properties.hazards`),
shown in the offer before accepting and on the job screen. A tradie adds one from the job ("Found a hazard at
this property?"): a dated line on the property, the owner texted. Owner terms: owners tell us the hazards they
know of (the Health and Safety at Work Act shared duty). Agreement: tradies manage their own work safety and
report hazards they find.

**5. Words, and the agreement in the app.**

- Owner terms: HostFix decides problems from the photos, times and locations; owners who misuse "Something's
  wrong" can lose access (built: More > Owners > owner > "Remove this owner's access", which stops their
  sign-in and refuses any new job at their cost); "If the tradie can't get in, the call-out is charged" (also
  under the access notes); changing codes is the owner's job, with a reminder on the property page for 14 days
  after a job; damage claims go to the tradie's public liability insurer, HostFix supplies photos and times.
- **Agreeing in the app was promised but not built. It is now.** `tradies.agreement_version` and `agreed_at`;
  the version is `TRADIE_AGREEMENT_VERSION` in `src/lib/tradies/service.ts`, which is also the date at the top
  of the agreement. A tradie who has not agreed to the current version gets no offers (both eligibility
  queries) and sees "Read and agree to the tradie agreement" on their home page and profile. **Every tradie
  already on the network has to agree once after this is deployed**, so text them first. To change the
  agreement: edit the page and bump the version; everyone agrees again before their next offer.
- **A platform fee change waits 30 days** (`FEE_NOTICE_DAYS`) once a market has tradies: saving a new fee
  writes it down to start 30 days later and texts every tradie; the timer starts it (`applyScheduledFees`).
  Putting the old figure back calls it off. A market with no tradies yet changes at once.

**6. Open: an owner can still cancel free after "On my way".** Cancelling is free until the tradie taps
Arrived, even once they have tapped On my way and are driving there. Joe has not decided whether to charge a
fee for that. Nothing is built. **Decided 2026-11-23: it stays free; the tradie bears their travel; after
Arrived the call-out is charged.**

**7. The 12-month rule (decided 2026-11-19), recorded here.**

- Owners HostFix introduces stay at the 15% fee for every job through the app, permanently.
- The no-direct-dealing rule lasts 12 months from the first job; before then a tradie can buy an owner out at
  $250 per property; after 12 months they may go direct. **Not built.** The tradie agreement section 10
  now says the decided rule (third entry for 20 November, above).
- 1% applies only to a tradie's pre-existing clients (their own customers they bring onto the app). Not built:
  record only.
- Hourly jobs (later): a parts run counts as time on the job for up to 30 minutes. Record only.

---

## 2026-11-20 — Parts: a fixed price list, the receipt plus 20%, and asking first

What the founder decided after a dispute stress-test (summarised): parts at cost with no fee left HostFix
paying the card fee on every part, gave tradies no reason to source well, and an owner disputing a part had
nothing to compare it with. So: a fixed price list for common parts, the merchant's price plus 20% for anything
else, receipts that only HostFix sees and checks, and the owner asked first above the no-ask limit. **This
replaces the old rule "parts are passed on at cost, no fee"** everywhere (AGENTS.md, pricing.ts, the terms,
the tradie agreement and pages, the price list email). Parts added before today stay at cost.

**The rules, as built** (`src/lib/jobs/parts.ts`, sums in `src/lib/jobs/pricing.ts`):

1. **Small parts up to `partsIncludedCents` (NZ$30) are in the price.** An off-list part at or under it is
   refused with that reason. Price-list parts are always charged, however cheap (a bulb is NZ$13).
2. **Price list** (`price_list_items`, per market, edited on More > Markets). A list part is charged at its
   list price, any quantity (1 to 50), with no receipt. Owner pays the list price; the tradie gets it less 3%
   (`LIST_PART_FEE_BPS`, rounded to the cent); HostFix keeps the 3%, which covers the card fee. Two GU10s at
   NZ$13: owner 2600, tradie 2522, HostFix 78.
3. **Off the list: receipt plus 20%.** The tradie enters what it is, the receipt total including GST, the
   amount of it for this job (packs, van stock), an optional receipt date, and uploads the receipt as a photo,
   a screenshot or a PDF from files (not camera-only). Owner pays amount x 1.20. The 15% fee is taken from the
   20% only: tradie gets amount + 17%, HostFix 3%. NZ$300: owner 360, tradie 351, HostFix 9.
4. **The receipt is seen only by staff (and the tradie who sent it).** The owner sees the part, the quantity,
   the price and "Receipt checked by HostFix" (or "Receipt to follow", or "HostFix is checking it").
5. **Ask first, on any job** (menu jobs too, from "Add parts", not only through a quote). If the job's parts
   stay within `partsApprovalCents` (NZ$150) and everything extra on the job stays within the property's
   overall limit (its own, or the market's NZ$600), they are added at once and the owner is texted ("Dave
   needs a tap cartridge, NZ$31.41, within your NZ$150 no-ask limit"). Above that, the owner approves on the
   job page with the existing quote buttons, before anything is bought. A quote is now for work only.
6. **Receipt to follow** is allowed at Job done (a tick). The owner is charged as normal; the tradie's payout
   is `held` (`src/lib/billing/holds.ts`, now shared with the 19 Nov job checks). The receipt can be added
   from the job page afterwards, which releases the payout if nothing else holds it. **After 7 days with no
   receipt the part is refunded to the owner automatically** (a Stripe refund with its own idempotency key; if
   the card had not been charged yet, it simply comes off the charge), the tradie's payout drops by their
   share of it, both are texted, and the rest is released.
7. **Receipt checks go straight to the queue** ("Check a parts receipt", one-tap Approve or Hold on the queue
   and the job page) and hold the payout: a receipt dated more than 90 days before the job (from the date the
   tradie enters; reading a date out of a receipt photo or PDF was not cheap or reliable, so it is not done);
   an amount for the job over the receipt's total; the same receipt (the same file by its SHA-256
   fingerprint, or the same tradie, total and date) used on jobs that together claim more than its total.
   Hold texts the tradie neutrally.
8. **Cancelled after approving work:** parts already bought that cannot go back are charged at the receipt's
   cost, no markup, all to the tradie, by staff on the job page ("Charge parts bought before it was
   cancelled"), once per job.
9. **Words** (owner terms, owner and tradie landing copy, tradie agreement, price list email, owner job page),
   from `partsWords`: "Small parts up to $30 are in the price. Common parts are on the price list at a fixed
   price. Anything else is charged at the merchant's price plus 20% for sourcing it." Prices include GST.
   Never "retail". Owner-supplied parts: no parts charge, and a fault in them is not covered by the tradie's
   30-day callback. A faulty part the tradie supplied: they handle the supplier warranty; labour under the
   30-day callback. RUNBOOK: fitted parts are not refunded unless removed.

**The price list, as loaded** (`seed/parts-queenstown.json`, once, into an empty list). **Check every price
with the first tradies.** Both retailers refused automated visits (HTTP 403) on 19 Nov 2026, so each price was
read from the web search engine's copy of the product or category page named, not from the page itself.

| Code | Part | Price (incl. GST) | Source (19 Nov 2026) |
| --- | --- | --- | --- |
| PSA-01 | Smoke alarm, photoelectric, 10-year battery | NZ$39.98 | Bunnings NZ, Family Shield 10 year round mini, https://www.bunnings.co.nz/brands/f/family-shield |
| PTP-01 | Tap washer kit | NZ$11.73 | Bunnings NZ, FIX-A-TAP Assorted Washer Kit 26 pack, https://www.bunnings.co.nz/fix-a-tap-assorted-washer-kit-26-pack_p0137789 |
| PTP-02 | Mixer tap cartridge (40 mm) | NZ$31.41 | Bunnings NZ, FIX-A-TAP 40mm Flat Mixer Tap Cartridge, https://www.bunnings.co.nz/fix-a-tap-40mm-flat-mixer-tap-cartridge_p0272017 |
| PTL-01 | Toilet cistern inlet valve | NZ$26.24 | Bunnings NZ, FIX-A-LOO Hush Fill Cistern Inlet Valve, https://www.bunnings.co.nz/fix-a-loo-hush-fill-cistern-inlet-valve_p0422772 |
| PTL-02 | Toilet flush valve and button (dual flush) | NZ$65.75 | Bunnings NZ, Fluidmaster Dual Flush Toilet Cistern Valve and Button, https://www.bunnings.co.nz/fluidmaster-dual-flush-toilet-cistern-valve-and-button_p0281419 |
| PTL-03 | Toilet seat, soft close | NZ$75.61 | Bunnings NZ, Hydrowater White Bianco Soft Close, https://www.bunnings.co.nz/hydrowater-white-bianco-soft-close-toilet-seat_p0174335 |
| PSH-01 | Shower head, fixed | NZ$117.00 | Mitre 10 NZ, Felton Shower Head 65mm Chrome SKU 156035, https://www.mitre10.co.nz/shop/felton-shower-head-w-65mm-dia-d-125mm-chrome/p/156035 |
| PLT-01 | LED bulb, bayonet (each) | NZ$15.93 | Bunnings NZ, Philips A60 B22 1700lm 14.5W, https://www.bunnings.co.nz/products/lighting-electrical/light-bulbs-globes/bayonet-cap-globes |
| PLT-02 | GU10 LED downlight bulb (each) | NZ$13.00 | Bunnings NZ, Osram GU10 495lm 5W dimmable, https://www.bunnings.co.nz/products/lighting/light-bulbs-globes/downlights |
| PEL-01 | Double power point | NZ$15.13 | Bunnings NZ, DETA 10A Wide Spaced Double Power Point, https://www.bunnings.co.nz/deta-10a-wide-spaced-double-power-point_p0310613 |
| PEL-02 | Light switch, single | NZ$14.44 | Bunnings NZ, HPM 1 Gang Light Switch White, https://www.bunnings.co.nz/hpm-1-gang-light-switch-white_p0607148 |

Not on it: none of the ten asked for was left out, but two are worth a second look. The fixed shower head is the
one listing whose price was quoted exactly; cheaper heads (about NZ$43 to NZ$65) appeared only as approximate
figures, so they were not used. The cistern inlet valve is a bottom-entry model; side-entry valves cost more
(about NZ$52 to NZ$60). "Tap cartridge or washer kit" became two parts.

**Worked example on PL-01 (owner 22500, tradie 19000), all by hand in `tests/unit/parts.test.ts`:**

| What was added | Owner pays | Tradie gets | HostFix keeps |
| --- | --- | --- | --- |
| Mixer cartridge 3141 + inlet valve 2624 (no asking) | 22500 + 5765 = 28265 | 19000 + 3047 + 2545 = 24592 | 3500 + 94 + 79 = 3673 |
| NZ$300 off the list (over NZ$150: owner approved) | 22500 + 36000 = 58500 | 19000 + 35100 = 54100 | 3500 + 900 = 4400 |
| NZ$100 off the list, receipt never came | 34500 charged, 12000 refunded | 30700 - 11700 = 19000 | 3500 |
| Cancelled after approval, NZ$86.50 of parts bought | 8650 | 8650 | 0 |

**What changed:** migration `20261126000000_parts.sql` (adds only: `price_list_items`, `job_parts`, a file
fingerprint on uploads, `part_id` on job lines, the queue kind `receipt_check`, and the four menu notes that
said "at cost", changed only where they still read exactly as loaded); `seed/parts-queenstown.json` and
`seedPriceList` (seed-core, once per market, remembered in `app_state`); `pricing.ts` (quotes are labour
only; `listPartLine`, `receiptPartLine`, `partsApproval`); `parts.ts`; `holds.ts` (used by `openSettlement`
and the 19 Nov checks); `work.ts` (quotes, Job done, could not get in); `create.ts` (cancelling voids pending
parts); `settle.ts` (texts for a cancelled job's parts); the timer; the upload route (fingerprints, PDFs); the
photo uploader (photo or PDF); the tradie, owner and staff job pages; the queue; the Markets admin screen; texts
(`partsAdded`, `partsNeedApproval`, `receiptCheckHeld`, `receiptMissingTradie`, `receiptMissingOwner`,
`boughtPartsCharged`); terms (section 3), tradie agreement (5, 6), both landing pages, the price list email
and page (with the parts list), RUNBOOK, AGENTS.md, the demo (a list part on job 4; the quote on job 5 is now
NZ$685 of work).

**Decided while building, to confirm:**

- Price-list parts are charged even under NZ$30; the NZ$30 rule only stops off-list parts. Otherwise a NZ$13
  bulb on the list could never be charged.
- "The property's overall approval limit" counts everything extra on the job: approved quotes and all parts.
- Parts and a work quote are asked about separately; only one request can wait for the owner at a time.
- The receipt is visible to the tradie who sent it as well as staff (it is their own document). Never to the owner.
- A receipt-to-follow refund comes off the tradie's payout; if the owner's card had not been charged yet, it
  comes off the charge instead.
- The "amount over the receipt" and "receipt used twice" checks flag rather than refuse, as asked; the team
  decides.
- "Could not get in" takes every part off the job, the same as every other line.

**Not ours to change:** the live landing pages (`hostfix-landing/`, Lovable) still say "Bigger parts go to the
owner at cost when you add them to the job with the receipt" (`src/HostFixTradies.tsx`, the "Parts?" answer).

---

## 2026-11-19 — Checking that a job was really done, without the founder looking at every one

What the founder decided (summarised from his brief, not his exact words): stop a tradie tapping
"Arrived", photographing his shoe, tapping "Finished" and getting paid, without Joe reviewing every
job. A map pin for every property; the location checked at Arrived and at Finished; before and after
photos taken in the app; a minimum time on site; and the owner, not the team, asked first about a job
the app could not confirm. Only what is left goes to the dispatcher. Declining still never counts.

**The rules, as built:**

1. **A map pin for every property** (`src/lib/properties/pin.ts`). Adding a property, changing its
   street address or pasting a spreadsheet looks the address up and puts the pin there
   (`looked_up`). The property page shows it on a small map; the owner drags it, taps the map or uses
   "I'm at the property now", and presses "Yes, the pin is on the house" (`owner_moved` if they moved
   it). Until they do, the property list and page ask them to. A pasted spreadsheet is looked up 25 at
   once and the timer finishes the rest, ten a minute. A new street address clears the old pin.
2. **The location is checked at Arrived and at Job done** (`src/lib/jobs/checks.ts`), against the pin;
   with no pin, against the middle of earlier trusted arrivals (the 18 Nov rule); with neither, against
   this job's own Arrived tap at Job done. **Over 300 m, or no location, is a flag** (was 500 m; the pin
   is far more exact than the median). The tap is never refused. Both distances are on the job.
3. **Before and after photos in the app.** Arrived needs at least one "before" photo (a new upload kind)
   and Job done at least one "after" photo; "could not get in" keeps its photo rule. The photo button opens
   the camera (`capture="environment"`, one at a time). **Honestly: some phones still offer the gallery
   from the camera screen**, and a browser on a computer always does. Each photo is stamped with the
   server's time and the phone's location. The phone reads the photo's own date (EXIF DateTimeOriginal,
   with no extra library, `src/lib/files/exif.ts`) before shrinking it, and a date 30 minutes or more
   before the job was logged is a flag. A screenshot or saved image has no date, so no date is not a flag.
4. **Time on site.** Job done less than `min_minutes_on_site` (a market setting, 10) after Arrived is a
   flag. Diagnosis jobs, off-menu (look-and-price) jobs and "could not get in" are exempt. 0 switches it off.
5. **Who checks a flagged job.** No flags: paid exactly as before. Flagged: the owner's card is charged as
   normal, the tradie's payout is **held** (a new payout status), and the "job done" text asks the owner,
   in neutral words ("We couldn't confirm the tradie's location for this job. Can you check the photos and
   confirm it's fixed?"), linking to the job page, where the before and after photos sit side by side with
   **Yes, it's fixed** and **Something's wrong** (buttons; the link only opens the page).
   - Yes: the payout is released, due at its usual time (24 hours after the job) or now if later.
   - Something's wrong: the existing dispute (payout paused, dispatcher's queue).
   - No answer in `owner_confirm_hours` (a market setting, 48): a **trusted** tradie (10 or more finished
     jobs before this one, and no other flagged job in the last 90 days) is paid and the flag stays on the
     record; anyone else goes to the queue as **Check a job, then pay or hold**, with one-tap Approve and Hold
     on the queue and the job page. Hold texts the tradie, neutrally, that the payment is on hold.
   - **3 flagged jobs in 90 days** shows the tradie for review on the admin tradie page and list, and puts
     **Tradie's jobs keep being flagged** in the queue. Nothing is changed on their account.
   - Only jobs a tradie accepted and finished are checked. A test proves 12 passes and a lapsed offer
     create no flag and change nothing.
6. **Tradie agreement:** a job reported as done that was not done, including faked location or photos,
   means removal, and any money paid for it **must be repaid**. Clawback from future payouts was not
   practical: `settle.ts` has no step that takes money off a later payout. What it does have is a Stripe
   transfer reversal when a dispute ends in a refund, so section 7 now says that, and "if that cannot be
   done, you agree to repay it" (it previously promised "from your next payments", which the code never did).
   Owner terms (section 8) say a flagged job's payment may be held for the owner to confirm.

**What the dispatcher's queue sees now, and an estimate of the load.** Only: an owner saying something
is wrong (as before), a flagged job whose owner was silent for 48 hours and whose tradie is not yet
trusted, and a tradie with 3 flagged jobs in 90 days. An Arrived tap with no location or far away **no
longer** raises "Arrival not confirmed" by itself (the owner still has "The tradie isn't here"). Estimate,
on assumptions, not measurements: at 150 jobs a month (about 100 properties), if 10 to 15% are flagged
(phones refusing location, small menu jobs done fast), that is 15 to 25 owner questions a month. If two in
three owners answer, 5 to 8 go unanswered; once the regular tradies pass 10 jobs, perhaps half of those
are trusted, so **about 3 to 4 "check a job" items a month, plus disputes and the odd repeat offender:
roughly one a week**, against about 25 a month if every flagged tap went to the queue. Measure it after a
month: the admin job pages show every flag, and the audit log has `job.flagged`.

**The map service, and what it costs.** Researched in each provider's current documentation, 19 Nov 2026.

| Option | What it costs | Why not, or why |
| --- | --- | --- |
| **LINZ Data Service, "NZ Addresses"** (chosen, for the lookup) | **Free.** A free account and API key; the data is CC BY 4.0 | The government's own address points for New Zealand. Called by the server (WFS GetFeature with a `full_address ILIKE` filter). `LINZ_DATA_KEY`. No published request limit was found; the app sends one request per property, plus a few a minute from the timer. |
| **LINZ Basemaps aerial photos** (chosen, for the map) | **Free.** A "developer" key (ask LINZ) never expires and has no limit; the standard key expires after 90 days and allows 1,000 tiles a minute and 1,000,000 a month | Aerial photos, so the owner puts the pin on their own roof. Must show "LINZ CC BY 4.0 © Imagery Basemap contributors". `LINZ_BASEMAPS_KEY`. |
| OpenStreetMap tiles (the fallback map) | Free | Allowed for light use with the "© OpenStreetMap contributors" credit shown; may be blocked without notice if use degrades the service. Used only when no Basemaps key is set. |
| OpenStreetMap Nominatim | Free | Not used: one request a second for everyone, no autocomplete, bulk lookups (a spreadsheet import) discouraged. |
| Google Geocoding | US$5 per 1,000 after 10,000 free a month (third-party summaries of the March 2025 pricing; a billing account is needed) | A paid service: Joe approves those first. Not needed. |
| Mapbox | Storing a result needs "permanent" geocoding, which has no free tier | Paid. |
| Addressfinder | From about A$19 a month for 200 lookups (their plans page); 30-day trial | Paid. |

Nothing was signed up for. With no keys the app still works: no lookup, OpenStreetMap's street map, and
the owner places the pin. The map itself is Leaflet 1.9.4 (BSD licence, a new dependency of about 40 kB compressed),
loaded only on the property page.

**What changed:** migration `20261125000000_job_checks.sql` (adds only: two market settings and a map
centre, the property pin columns, the job check columns, photo stamps and the "before" kind, the `held`
payout status, two queue kinds); `src/lib/jobs/checks.ts`, `src/lib/jobs/confirm.ts`,
`src/lib/properties/pin.ts`, `src/lib/maps/geocode.ts`, `src/lib/maps/tiles.ts`, `src/lib/files/exif.ts`;
`markArrived` and `finish` in `work.ts`; `openSettlement`, `chargeJob` and `raiseDispute` in `settle.ts`;
`reliability.ts` (trust and flag counts); the timer; the upload route; the photo uploader and located
buttons; the owner's, tradie's and team's job pages; the queue; the admin tradie and market pages; the
property pages and import; the texts (`jobCheck`, `payoutCheckHeld`); the terms (6, 8), privacy, tradie
agreement (4, 6, 7, 8, 11), the landing copy; SETUP.md (step 7b), the setup checklist, the demo (pins, before
photos, and one flagged job waiting for its owner) and AGENTS.md.

**Decided while building, to confirm:**

- A looked-up pin counts as the reference before the owner confirms it. LINZ address points are the
  official position of each address; waiting for every owner would leave pasted properties unchecked.
- "10 or more finished jobs" means before this one, with any outcome ("could not get in" included).
- "Diagnosis/quote jobs" was read as every off-menu (look-and-price) job, even when a quote was then
  approved and done, a diagnosis-only outcome, and the menu's five diagnosis jobs (PL-06, EL-02, EL-03,
  HP-03, AP-01). The database does not store the menu file's "isDiagnosis" mark, so these are known by
  "diagnosis" in their name (`isDiagnosisJob`, `src/lib/jobs/checks.ts`); renaming one on the admin screen
  would bring it under the 10-minute rule.
- The owner's card is still charged straight away on a flagged job; only the tradie's payout waits. A
  refund then goes through the dispute as before.
- Released payouts keep the usual 24-hour hold: an owner who says yes after 1 hour does not make the
  tradie's money go sooner than a clean job's.
- After Hold, the queue item is closed with a note; the job page keeps the Approve button, and the payment
  stays held until someone presses it or the owner raises a problem.
- A stale photo is one dated 30 minutes or more before the job was logged (room for phone clocks).
- Flags are decided at Job done, from both taps. "No location" at Arrived alone no longer reaches the
  dispatcher during the job.

---

## 2026-11-18 — Missing the time no longer costs HostFix; the owner pays for what actually happened

What the founder decided (summarised from his brief, not his exact words):
HostFix should not lose its margin because a tradie is unreliable, so the rule
"miss the promised time and the call-out portion of that job is on us" goes.
Instead the owner never pays for speed that was not delivered, and a tradie's
own on-time record on the jobs they accept decides who is offered work first.
Declining a job must never count against a tradie: it protects their standing
as contractors. Added the same day for the owner's chosen tradies (the first
choice and backup): besides Accept and Pass they can suggest a later time, up to
7 days ahead, and the owner chooses to wait or send it to another HostFix tradie
now. When a chosen tradie passes, the owner is never told "passed" or "declined".

**Why.** The old credit put HostFix's margin (NZ$35 on a NZ$225 job) behind a
tradie's punctuality, which HostFix does not control: one late tradie could wipe
out several jobs' fees. The new rules keep the owner whole in a way that costs
HostFix nothing: they are not charged for a speed they did not get, and they
pay nothing at all unless a tradie does the job. Reliability is rewarded with
work, measured only on jobs a tradie chose to accept, so nobody is penalised for
saying no.

**The rules, as built:**

1. **No more missed-window credit.** `creditMissedWindows` is now
   `markMissedWindows` (`src/lib/billing/settle.ts`): it still sets
   `window_missed_at` and raises the queue item, and creates no credit and no
   owner text. Old rows are left alone. **Chosen for credits already pending:**
   a `missed_window` credit made before today still comes off its own job's
   charge in `openSettlement`, because the owner was told it would. No new ones
   can be made (nothing inserts them any more). Statements and the admin owner
   page still show the old ones, labelled as from before this change.
2. **Late on an urgent job, no urgent line for anyone.** When the tradie taps
   Arrived after the job's `respond_by` (the urgent deadline, the tier's
   `urgentResponseHours` from when the job was sent out, the same clock as
   before), the urgent line is voided: the owner pays 0, the tradie gets 0,
   HostFix keeps 0. The rest of the job is charged and paid as normal. On a tier
   that includes urgent, the tradie's share goes too. The offer text says "NZ$42.50
   of it only if on site by 2pm today", and the offer page says it in full.
3. **After hours is charged for what happened.** The after-hours line stays only
   if the Arrived tap is outside the market's working hours (`isAfterHours`:
   before 7am, from 4:30pm, or a day that is not a working day). The decision is
   made at Arrived (`markArrived`, `src/lib/jobs/arrival.ts`), not at finish or
   settle, so the owner sees the final lines on the job page, with a history line
   saying why ("No urgent fee: not charged, because the tradie arrived after the
   urgent deadline"), before the card is charged at the end, as now.
4. **Arrived taps that cannot be trusted are flagged.** Properties have no map
   position and no geocoding service was added. The reference is the median of
   earlier trusted Arrived taps at the same property (ones checked `ok` or
   `no_reference` that the owner did not dispute). No location, or more than
   500 m from the reference, raises **Arrival not confirmed** in the queue. The
   first visit with a location is recorded as "no reference yet" and raises
   nothing. The owner's "has arrived" text now links to the job page, which has a
   **The tradie isn't here** button (a button, never a link that acts), raising
   **Owner says the tradie isn't there** (texted to the founder too).
5. **The tradie picks an arrival window when accepting a normal job.** Two-hour
   windows inside working hours (by the wall clock, any day of the week, the last
   one ending at 4:30pm), ending inside the promise; one under way starts now.
   If none fits, the one choice is "any time before the promise". Stored on
   `jobs.arrival_window_start/end`; texted to the owner ("on site between 1pm and
   3pm today") and to the cleaner or guest who reported it, and shown on the job
   pages. On time for a normal job means arrived by the window's end. An urgent
   job's window is its deadline. The text link still only opens a page; each
   window is a button, and pressing one accepts.
6. **Nobody accepted within 3 hours** (normal jobs, counted from when it was sent
   out): the owner is texted "no tradie has taken the job yet. Our team is ringing
   round now. You pay nothing unless a tradie does the job", and **Nobody has
   taken it yet** goes to the queue and the founder's phone. A market setting,
   `unaccepted_alert_hours`, default 3 (More > Markets). Urgent jobs keep their
   own alerts.
7. **The on-time record decides network order.** After 10 arrivals, a tradie with
   fewer than 90% of their last 20 arrivals on time is offered network ("everyone
   else") jobs in a second wave, after the others' 15 minutes. They still get the
   offer. The first choice and backup are never moved by this. **Declining never
   counts**: passes and offers left to run out are not in the record, the 30-day
   scorecard no longer has an acceptance number, and the first-choice swap prompt
   uses on-time only. A test proves 12 passes change nothing.
8. **No-shows.** An accepted job with nobody on site by the promised time raises
   **Tradie not there: call them**. At 3 no-shows in 90 days the tradie is flagged
   on the admin tradie page and list, and **Tradie to talk to** goes to the queue.
   Nothing is changed on their account: removal stays a staff action.
9. **"Can't make that time, suggest another"** (first choice and backup only).
   From the offer page they pick a later two-hour window up to 7 days ahead. The
   owner is texted and chooses on the job page: **Wait for them** or **Send it to
   another HostFix tradie now**. Waiting makes the tradie's window the promise
   (`respond_by`), so on time, no-shows and at-risk are judged against it; an
   urgent job stops being urgent and its urgent and after-hours lines come off for
   everyone. Sending it on, or no answer within `counter_offer_hours` (a market
   setting, default 2), moves the job to the next tradie as normal and texts the
   chosen tradie "this never counts against you". While the owner is choosing,
   the cascade and the 3-hour alert wait. When a chosen tradie passes, the owner's
   job page says "Name isn't available for this one, so we've sent it to another
   HostFix tradie."

**Worked example: PL-01, owner 22500, tradie 19000, an urgent job logged at 10am
Monday (deadline 2pm).**

| What happened | Owner pays | Tradie gets | HostFix keeps |
| --- | --- | --- | --- |
| Arrived 1:59pm (on time) | 22500 + 5000 = 27500 | 19000 + 4250 = 23250 | 3500 + 750 = 4250 |
| Arrived 2:01pm (late) | 22500 + 0 = 22500 | 19000 + 0 = 19000 | 3500 + 0 = 3500 |
| Logged 9pm, arrived 10pm | 22500 + 5000 + 14000 = 41500 | 19000 + 4250 + 11900 = 35150 | 6350 |
| Logged 6:30am, arrived 7:15am | 22500 + 5000 = 27500 (no after hours) | 23250 | 4250 |
| Owner chose to wait for a later time | 22500 | 19000 | 3500 |

**What changed:** migration `20261124000000_on_time.sql` (adds only: the two
market settings, the job columns, `arrival_proposals`, new queue kinds);
`src/lib/jobs/arrival.ts`, `src/lib/tradies/reliability.ts`, `markArrived` and
`reportTradieAbsent` (`work.ts`), the cascade (`acceptOffer` with a window, the
second wave, `suggestLaterTime`, `answerLaterTime`, `expireLaterTimes`,
`alertNotTakenYet`), the timer, the texts, the offer page, the tradie's home,
the owner's job page, the admin job, tradie and market pages, statements, the
terms (section 4, and section 3 on after hours), the tradie agreement (sections
3, 4, 6, 8 and 11), the owner and tradie landing copy, the home page, the price
list, the runbook, AGENTS.md and docs/PLAN.md. Fee percentages, menu prices and
surcharge amounts are unchanged.

**Decided while building, to confirm:**

- An after-hours line is only ever removed, never added: a normal job attended at
  night does not gain one, because the owner never agreed to it.
- When the owner waits on an urgent job, the after-hours line goes as well as the
  urgent one: both only exist because the job was urgent.
- A no-show is counted when the promised time passes with the tradie not there,
  even if they turn up later. Being late to their own window but inside the
  promise is "not on time" (it counts in the record) but not a no-show.
- The network-order record is the tradie's last 20 arrivals, all trades, all time,
  so a tradie can earn their place back. 10 arrivals before it applies.
- A text YES reply, or a job the team assigns, has no window: the promise is the
  deadline. The tradie's home page asks for the window in a drop-down before
  Accept.
- The 3 hours are counted from when the job was sent out, so a guest report waiting
  for the owner's yes is not counted.
- **Quiet hours (added the same day).** The two new owner texts, "nobody has
  taken it yet" and a chosen tradie's later time, are never sent between 9pm and
  7am market time: they are held and go at 7am. The queue item still appears at
  once. On a normal job the 3-hour and 2-hour clocks count only 7am to 9pm, so a
  job logged at 7pm alerts at 8am, and a later time suggested at 10pm is texted at
  7am with until 9am to answer. Urgent jobs are unchanged: any time, plain clock.
  7am and 9pm are their own constants (`TEXTING_STARTS`, `TEXTING_ENDS` in
  `src/lib/time.ts`), not the market's working hours (7am to 4:30pm), because
  when tradies work and when it is fine to text an owner are different questions.
  Other texts are not held (none were before).
- The terms read the 3 and 2 hours from the launch market's settings
  (`config/markets.ts`), and the tradie agreement reads its limits (10, 90%, 20,
  3 in 90 days, 7 days, the window length) from the code's constants.
  `tests/unit/legal.test.ts` fails if they, the market defaults and the
  database's column defaults disagree. An admin changing the hours for a market
  on the Markets screen still needs the terms changed by hand.
- The dispatcher still cannot move an accepted job to another tradie from a screen;
  for a no-show they cancel and log it again.
- The owner's "isn't available" line is on the job page's history, not a text.
- The terms and the tradie agreement keep the date 18 November 2026. Tradies who
  agreed before today have not re-agreed to the new sections.

Built on 2026-11-18: all of the above.

---

## 2026-11-18 — A cleaner is a person, not a link

The founder, in his words:

> "A cleaner is a person, not a link. The owner adds a cleaner by name and
> mobile number and ticks the properties they look after, and the cleaner gets
> one link for life that shows the list of houses they may report on, across
> every owner who has added that number. A forwarded link opens nothing until
> the phone proves the number with a six-digit text code, once. Unticking the
> cleaner removes the house from their list. Every report is signed with the
> cleaner's name. Owners can put properties into named groups and assign a
> cleaner to a group, so a property added to the group later is covered
> automatically. The guest QR card stays per property and anonymous. A manager
> can print every QR card at once and can paste a spreadsheet of properties in."

**What was built:**

- **Tables** (migration `20261123000000_team.sql`, safe to run twice, Row Level
  Security on with no policies): `team_links`, one per person (a user, known by
  their mobile) holding their one link; `team_members`, one per owner per person,
  with the name that owner knows them by and their setting; `property_groups` and
  `property_group_members`; `team_access`, which properties and groups each team
  member may report on; and `jobs.team_member_id`. Adding, changing and removing
  a team member, and making, changing and deleting a group, each write their
  audit entry in the same database step (`team.added`, `team.properties_changed`,
  `team.removed`, `group.created`, `group.changed`, `group.deleted`).
- **The owner's side** (`/app/team`, one tap from Properties, and the **Add a
  cleaner** button on each property page): **Add a cleaner or co-host** with name,
  mobile, the houses to tick, and **Send a tradie straight away** or **Ask me
  first**. The app texts them their link. Each person's page shows their link to
  copy, lets the owner change everything but the mobile, and **Take off my team**.
  Groups (create, rename, add and remove houses, delete) appear only for owners
  with 3 or more properties.
- **The cleaner's link** (`/r/<link>`, `src/lib/team/`): on a phone without the
  `hf_team` cookie it shows only "Text me the code" to a masked mobile. The code
  is the same six-digit sign-in code (10 minutes, 5 tries). Right, and the phone
  gets a cookie for about a year (the most a browser keeps one), signed against
  the link. Then it lists their houses across every owner (name, suburb, and the
  owner's first name when there is more than one owner), and the usual report
  form for the chosen one, with no name box: "Sent as Mele". Only covered
  properties appear.
- **Signed with their name**: the job's reporter is the name the owner gave them
  and their mobile, `team_member_id` is set, the audit actor is `team:<id>`, the
  owner's text says "Mele logged ..." (or, for **Ask me first**, the new
  `team_report` text "Mele reported ... You asked to say yes first. Send
  someone?"), and the owner and admin job pages say "Mele reported this from
  their team link". An "ask first" report waits like a guest's and never commits
  the owner to urgent; "Mele says this is urgent" is put in the description.
- **The older per-property team link keeps working** for anyone who has it. The
  property page no longer offers it once the owner has anyone on their team; until
  then it sits under "Or share this property's link", behind **Add a cleaner**.
- **Print every QR card** (`/app/properties/cards`): every covered property's
  guest card, one to a printed page, from the same markup as the single card.
- **Add many at once** (`/app/properties/import`): one box, one property per line
  (name, street, suburb, postcode, access notes; tabs or commas; a heading line
  is skipped), a table that checks every line before saving, at most 200 lines.
  Lines without a problem are saved in one database step, each through
  `createProperty`, so Portfolio and the audit log work as usual; with a card on
  file each is covered straight away, as "Cover this property" would.
- **Demo**: Sam has Mele on his team with both his houses, job 1 is signed by her,
  and the demo menu has **Mele (cleaner) > Be them** (straight to her houses) and
  **Mele's link, forwarded** (the code screen).
- **Words**: terms section 5 and the privacy statement say what is held about a
  team member and who can send a tradie (both dated 18 November 2026); the owner
  page's "How it works", README, RUNBOOK, TRY-IT and AGENTS.md.

**Decided while building, to confirm:**

- "Default to the property's team setting today": the per-property team link
  always sent a tradie straight away, so **Send a tradie straight away** is the
  default.
- A report is signed with the name the owner typed, not a name the cleaner
  chose, so each owner sees the name they know. Two owners can call the same
  person different names.
- A property can be in more than one group. Deleting a group keeps its houses.
- Re-adding someone after **Take off my team** reuses the same record, so old jobs
  still show who reported them, and texts them their link again.
- The owner cannot change a team member's mobile; they take them off and add the
  new number. Nobody, staff included, can replace a person's link from a screen
  yet (it would need a button for staff).
- A cleaner whose mobile is on the team is a user without an owner account. If
  they later sign up as an owner with that mobile they are told it already has
  an account; staff would need to make them an owner by hand.
- Imported properties go into the market chosen on the import page (the first
  open one by default), on the membership the Add a property form starts on.

Built on 2026-11-18: all of the above.

---

## 2026-11-18 — Urgent is NZ$50, and both surcharges carry the 15% fee

The founder, in his words:

> "The daytime urgent fee is too high: during business hours most firms do not
> charge a same-day premium, so a local owner can beat NZ$90 by ringing round.
> Urgent (within 4 hours) drops to NZ$50 and is described as what it buys: the
> tradie drops what they are doing. After hours stays NZ$140. HostFix takes its
> 15% on both surcharges, the same as on every other dollar; they no longer go
> to the tradie in full. The tradie still gets the urgent and after-hours money
> on top of their menu share, and urgent work is still never discounted."

**Worked example: the dripping tap (PL-03), NZ$235 on the menu (owner 23500 cents, tradie 20000).**
15% of 5000 is 750 and 15% of 14000 is 2100, both exact.

| The job | Owner pays | Tradie gets | HostFix keeps |
| --- | --- | --- | --- |
| Booked, no surcharge | 23500 | 20000 | 3500 |
| Urgent | 23500 + 5000 = 28500 | 20000 + 4250 = 24250 | 3500 + 750 = 4250 |
| After hours | 23500 + 14000 = 37500 | 20000 + 11900 = 31900 | 3500 + 2100 = 5600 |
| Urgent and after hours | 23500 + 5000 + 14000 = 42500 | 20000 + 4250 + 11900 = 36150 | 6350 |

A surcharge that does not divide evenly rounds the fee to the nearest cent
(3333 cents: fee 499.95, so 500; the tradie gets 2833).

**What changed:**

- **Queenstown urgent is NZ$50** (5000 cents): `config/markets.ts`,
  `seed/menu-queenstown.json`, the default for a new market copied from nothing
  (`src/lib/markets/admin.ts`), and migration `20261122000000_urgent_fifty.sql`,
  which changes the Queenstown row only while it still says 9000, so a second
  run, or a price the admin has since set by hand, is left alone.
- **Jobs already logged keep what they were quoted.** Each job's prices are
  copied onto its own lines when it is logged; the migration does not touch
  them, and a test proves a later market change does not move a logged job.
- **The fee applies to surcharges** (`surchargeShare` in `src/lib/jobs/pricing.ts`):
  the urgent and after-hours lines give the tradie the surcharge less
  `platformFee(cents, market.platformFeeBps)`, in whole cents. Refund splits,
  the missed-promise credit, statements and payouts already work from each
  job's lines, so they follow without change. Parts stay at cost, no fee.
- **The tradie's offer text shows their share** (it always used the job's
  tradie total): an urgent PL-01 now reads "Pays NZ$232.50" (19000 + 4250).
- **Words:** the report screen's choice is now "Get someone there within 4
  hours", "The tradie drops what they are doing to come. NZ$50 more.", with
  the after-hours amount on its own line, all read from the market. Changed:
  the price list (email and thank-you page), the owner page and its proof line,
  the tradie page (now "Urgent adds NZ$42.50 to your pay and after hours adds
  NZ$119"), the terms (section 3), the tradie agreement (section 6, "Pay"), the
  tradie's job screen and profile, the admin Markets screen hints, AGENTS.md,
  docs/PLAN.md, docs/TRY-IT.md, docs/DEMAND-TEST.md and docs/LEGAL-TODO.md.
  Three new placeholders for the landing copy: `{{urgent_share}}`,
  `{{after_hours_share}}`, and `{{platform_fee}}`.

**Decided while building, to confirm:**

- A membership that includes urgent (none is sold today) now costs the platform
  the tradie's share, 4250, not the whole 5000.
- The owner terms now say the tradie gets each surcharge "less our 15% fee".
  Saying the split to owners is optional; take it out if you would rather not.
- The legal pages' "last updated" date moved to 18 November 2026 for the
  terms and the tradie agreement. Tradies who agreed before today have not
  re-agreed to the new section 6.

Built on 2026-11-18: all of the above.

---

## 2026-11-17 — Free to join. The money is the 15% on every job.

Owners who rang after the first ads all said the same thing: "$600 a year for
maintenance isn't relevant to me." They were comparing the membership with what
they spend on repairs, not valuing the guarantee, because nobody values a
guarantee from a company that has never turned up for them. The friction is the
card step before the first job, not the number on it. $1 a month has the same
friction as $99.

**The model from today:**

- **Owners pay nothing to join.** No membership, no deposit. They add a property,
  put a card on file, and pay the fixed menu price when a job is done. The 15%
  platform fee is inside every menu price, as it always was.
- **Managers pay nothing to join either.** The Portfolio retainer stays built and
  is not pushed: it is still a choice on the add-property and Billing screens
  for a manager who wants one bill, and one tick on More > Markets hides it.
  A manager is asked to start with 10 properties for 60 days so the tradies
  can handle the volume: that is capacity, not price.
- **The response promise stays: on site within 24 hours, or 4 when urgent.** The
  "that month's membership is free" credit has nothing to credit. Replaced by:
  miss the time and the owner is not charged the call-out portion of that job
  (the market's diagnosis fee, NZ$225 in Queenstown, capped at the job's price).
  The tradie is still paid in full; the platform wears it.
- **Every tradie must have public liability insurance on file**, with the policy
  number and expiry. No insurance, or expired insurance, and the app offers them
  nothing, the same rule as licences.
- **Founding deposits already paid** are refunded in full. There is no first
  bill to take them off.
- **Jobs, quotes, surcharges, payouts and disputes do not change.**

**Why free beats cheap.** Any card step before the first job loses a third of
signups. $0 gets the property into the app, the QR card into the house and the
cleaner onto the link, and the first job makes the sale. A free app is also how
cleaners and managers put whole portfolios in.

**What this does to the money.** A property brings 2 to 4 jobs a year at about
NZ$235, so NZ$70 to NZ$140 a year in platform fee. Queenstown alone tops out
near NZ$200k a year. The business is national, and the levers are volume
discounts from tradies (open spec 3 below, lifting the take from NZ$35 to
about NZ$70 a job), Portfolio retainers when a manager wants guaranteed
capacity, and a low cost per property from owner lists rather than ads.

**Towns open on demand.** Owners anywhere in New Zealand can add a property.
A town opens for jobs only once it has tradies in every trade; until then an
owner there is told so when they try to log a job, and the admin is shown which
towns have properties waiting.

### Code to change

- Essential becomes a NZ$0 tier: the property is a member as soon as a card is
  on file, with no subscription and no monthly invoice. The code paths for a
  priced membership stay, for Portfolio and for a paid tier later.
- The missed-promise credit becomes the call-out credit above.
- Tradies: insurance policy number and expiry on their profile, required before
  approval and checked at offer time.
- Owner page, price list, thank-you page and ads: "free to join, fixed prices,
  pay when it's fixed". The founding deposit button goes. Refund paid deposits.
- Legal pages: a real privacy statement and tradie agreement written from
  `docs/LEGAL-TODO.md`, agreed to in the app with the time recorded. Owner
  terms likewise. Reviewed by Community Law before the first job, and by a
  lawyer at around 100 properties.

Built on 2026-11-17: everything above except the legal pages

### 2026-11-17 — Tradies: the insurance certificate is uploaded, the LBP number is optional, only the admin approves

The founder, in his words:

> "When a tradie signs up it has to have public liability insurance, and it has
> to be a document they upload, not just typed details. A Licensed Building
> Practitioner (LBP) number matters for some building jobs but is not needed for
> most, so it is optional. Tradies have their own accounts, but only I (the
> admin) can approve them; nobody is offered work until I approve."

**What changed:**

- **The certificate of currency is uploaded.** A PDF, JPG or PNG, up to 4 MB,
  beside the insurer, policy number and expiry date. It is a new kind of file
  (`insurance_certificate`) on the tradie, stored with the other photos and
  files, and opened through `/files/[id]`, which lets only staff and that tradie
  see it (not an owner they work for, not another tradie). The newest is the
  current one; older ones stay listed as a record. Code:
  `src/lib/tradies/certificate.ts`, `src/lib/files/uploads.ts`.
- **Where it is uploaded:** the tradie's profile (Insurance section), the admin
  tradie page (staff can open it to check it, and upload one a tradie emailed
  in), and the public sign-up form at /tradies. A certificate sent with the
  sign-up form is kept with the lead, seen only by staff, and moves to the
  tradie when the lead is made a tradie. Where file storage is not set up, the
  field still shows, with a note that it can be added later from the profile.
- **No certificate, no approval and no offers.** `insuranceProblem()` reports
  "certificate is not uploaded" when the three details are there but no
  certificate is, so the admin's Approve button refuses, and the offer query and
  the check at accept time skip anyone without one. The 30-day "insurance
  running out" warning still goes by the expiry date; its text now asks for the
  new certificate too.
- **The LBP number is optional.** A text field on the profile, the sign-up form
  and the admin page (with a link to the public LBP register search, as linked
  from www.lbp.govt.nz). Nothing waits on it. Saved on `tradies.lbp_number`
  and `leads.lbp_number` (migration `20261121000000_insurance_certificate.sql`).
- **Only the admin approves.** A tradie still waiting for approval can sign in
  to their own account, but every tradie page except their profile sends them
  back to it, under the banner "Waiting for approval: we'll text you". No
  offers, jobs or pay. Approval is a staff action only; a tradie's own switch
  is pause and back, and only once approved. A test proves a waiting tradie
  with perfect insurance and licences is never offered a job.
- **Audit entries:** certificate uploaded (on the tradie, or on the lead from
  the sign-up form), certificate moved from a lead, LBP number saved. Each is
  written in the same database step as the change.
- Legal page (tradie agreement, section 2), the tradie landing page, RUNBOOK
  ("A new tradie", "Insurance running out") and AGENTS.md now say the same.

**Decided while building, to confirm:**

- **Criminal history check is the Ministry of Justice record, not police vetting.**
  NZ Police vetting is only open to approved agencies (care of children or
  vulnerable people, schools, law enforcement), so HostFix cannot use it. The
  tradie agreement (section 2) now says the tradie requests their own criminal
  record from the Ministry of Justice (free, about a week) and sends it to us
  before their first job. Older entries below that say "police vetting" mean this.

- On the public sign-up form the certificate is asked for but **not
  required**, so no tradie is lost at the first step; it is required before
  approval. The insurer, policy number and expiry are typed in on the profile
  (or by staff from the certificate), not on the sign-up form.
- Tradies already approved with no certificate on file **stop getting offers**
  from this change until one is uploaded. The admin tradie page shows who.
- The dispatcher's "give this job to a tradie" button now checks the tradie can
  take it before writing anything, so a refused assignment leaves no record of
  an offer behind.

Built on 2026-11-17: all of the above.

---

## 2026-11-17 — A second tier for property managers (Portfolio)

The first inbound owner-side enquiry was not an owner. It was a property
manager with 63 properties. Managers are a real second segment, not a special
case: roughly a quarter of Queenstown's short-stay listings sit under
professional management, so this buyer will come back.

**They are not buying the same thing.** An owner with one holiday home is
buying a phone number to ring — peace of mind they do not currently have. A
manager already has tradies, systems and staff. What they lack is capacity:
the job their own people cannot get to, Friday at 4pm in peak season, with a
guest already in the house. Selling a manager 63 memberships is selling them
something they believe they already own, and it prices at $6,237 a month,
which ends the conversation.

### The structure

**The platform fee never varies: 15% of every job, every tier, every
portfolio size.** That is the spine. Only the access fee changes.

| Tier | Who | Access fee |
| --- | --- | --- |
| Essential | Owners, 1-9 properties | $99 per property per month |
| Portfolio | Managers, 10+ properties | A retainer banded by portfolio size |

Portfolio bands, per month:

| Properties | Retainer |
| --- | --- |
| 10-24 | $600 |
| 25-49 | $900 |
| 50-99 | $1,200 |
| 100+ | By arrangement |

A manager with 63 properties pays $1,200 a month plus 15% of jobs — around
$1,975 a month on an estimate of 25 overflow jobs.

**Why a band and not a per-property rate.** What a manager buys is guaranteed
response capacity, and capacity does not scale one-to-one with doors. It
scales with how many things break at once. A band says that honestly and
survives the obvious question on a sales call.

### The intro offer, in both tiers

The rule is the same — a small commitment to start — but the instrument
differs, because discounting a manager anchors them to the lower number and
makes month four a fight.

- **Essential: lower the price.** Half price for the first three months.
- **Portfolio: lower the scope.** A 60-day pilot on 10 properties at the
  10-24 band, then the real band. No discount is given, so there is no
  discount to claw back.

The pilot is also how the prices get tested. Every price in the menu is
researched rather than observed, and ten properties for 60 days produces real
job costs before the other 53 are priced.

### What is built (the app bills Portfolio itself)

- **A tier says how it is charged.** `billingBasis` on `MembershipTier`
  (`config/markets.ts`) is `per_property` (Essential) or `per_account`
  (Portfolio), and a per-account tier carries its bands. Both are columns on
  `membership_tiers` (migration `20261119000000_portfolio.sql`), editable on
  Admin > Markets > the market > Memberships, with plain-language labels. The
  bands are checked there: lowest first, no gaps or overlaps, only the top band
  open-ended or "by arrangement". Queenstown has Portfolio with the bands above.
- **The membership belongs to the account.** A new `portfolios` table holds the
  one retainer: the subscription, the band it is billed at and how many
  properties that was worked out from. Each property under it points at it and
  keeps the portfolio's status, so jobs, guest reports and cover checks are
  unchanged. Essential is untouched: still one subscription per property.
- **The owner picks Portfolio once**, on the Billing page or as the membership
  for a new property. Properties not yet paying for themselves join it, and so
  does every property added after. There is no per-property card page. The
  retainer cannot start below 10 properties ("Portfolio is for 10 or more
  properties"). The Billing page shows the one retainer, the band, the number
  of properties and the next payment date.
- **The band follows the property count.** Adding or taking a property off
  re-checks it (`bandFor` in `src/lib/markets/bands.ts`, `rebandPortfolio` in
  `src/lib/properties/portfolio.ts`). A change goes to Stripe for the next
  monthly payment, never a part-month charge, and is written to the audit log.
- **Jobs are the same.** Menu price, surcharges, the 15% fee, the owner's card
  charged and the tradie paid, exactly as for Essential.
- **The numbers count each retainer once.** Monthly membership income is
  per-property members times their price, plus each Portfolio retainer once.
- **Content:** `{{portfolio_from}}` (the lowest band) and a second "What it
  costs" card for managers on the owner page.

### What is still done by a person

- **100 or more properties is priced by arrangement.** The app never sets that
  price. Starting a Portfolio of 100+ is refused with a message, and the queue
  gets a "Portfolio price needs a person" item. An account that grows to 100
  keeps paying the 50-99 band until the admin sets the agreed retainer on the
  owner's page under Owners (it then takes effect from the next payment).
- **Fewer than 10 properties.** An account that drops below 10 stays on the
  lowest band and goes to the queue. Nobody is moved to Essential
  automatically.
- **The 60-day pilot.** A Portfolio with exactly 10 properties is billed at the
  10-24 band, which is the pilot. The 60 days themselves are not tracked by the
  app: note the start date and the review date below, and talk to the manager
  before day 60.
- **Missed promises on a Portfolio property** are not credited automatically
  (see "Owner decisions still outstanding").

Portfolio pilots under way (manager, start date, review date):

<!-- Add each pilot here: name, the date the retainer started, the date 60 days on. -->

### Settled in the build, to confirm with the founder

These were not covered by the decision. Each was the simplest reading, and
each can be changed:

- Taking a property off a Portfolio stops its cover at once (there is no
  part-month refund, as the retainer is for the account). The band drops from
  the next payment.
- An owner already paying Essential for a property keeps that subscription
  when they pick Portfolio. Only properties not yet paying join. To move one
  across, cancel its Essential membership; once the month it paid for has run
  out, add it to the Portfolio from its page.
- The founding deposit is never taken off a Portfolio retainer (Portfolio has
  no discount).
- Referral rewards are not paid for properties on a Portfolio (the reward
  counts a property's own monthly payments, and a Portfolio property has none).
- A market that offers no Portfolio shows an `[EDIT]` marker where
  `{{portfolio_from}}` would be, so the gap is counted on the admin screen.
- The first draft of this entry listed a `tier: "essential" | "priority"`
  union in `src/lib/content.ts` to fix. It no longer exists, so nothing needed
  changing there.

---

## 2026-11-16 — The demand test is built; real prices loaded; Priority removed

Done in the code (branch `claude/hopeful-hamilton-yd41nf`):

- **The researched menu is live.** `seed/menu-queenstown.json` is the 59 researched jobs and the
  `.proposed` file is gone. The 27 money tests were re-derived by hand from the new prices, not pasted
  from output (`tests/unit/money-flow.test.ts` header shows the working). Surcharges, off-menu fee,
  payout and approval limit are the new numbers, in the seed and in the `config/markets.ts` defaults.
- **The five `needsLocalQuote` jobs and the two add-ons start switched off** (`startsOnTheMenu` in
  `src/lib/db/seed-core.ts`), so 52 jobs can be booked and are on the price list. Switch one on from
  More > Markets once a local has confirmed its price.
- **25 jobs are owner-only** (`guestVisible: false`): upkeep, compliance checks, outdoor and seasonal
  work that a guest has no reason to report.
- **Priority is gone.** One membership, Essential, NZ$99. The code can still hold a membership that
  includes urgent call-outs (tested), but none is offered.
- **After-hours is before 7am, from 4:30pm, and all of Saturday and Sunday** (the row above: "after
  4:30pm and Saturdays"). Working hours can now be set to the half hour (migration
  `20261118000100_half_hour_working_day.sql`). Queenstown: 7am to 4:30pm, Monday to Friday. The old
  default was 7am to 6pm, Monday to Saturday. Public holidays are still treated as normal days: open spec 1.
- **The owner page is the demand-test page**: real prices, a NZ$99 refundable founding deposit as the
  first button and "Not yet: just send me the price list" as the second, 25 founding spots that stop
  taking cards when gone, the full price list on the thank-you page and by email (with a link back to the
  founding spot), and a 14-day scorecard on the leads page. `docs/DEMAND-TEST.md` is how to run it.
- **The pass mark is three owners with a card down** (`TARGETS` in `src/lib/leads/demand-test.ts`).
  Ten owner leads and two handymen, a plumber and an electrician are shown alongside it as signs, not
  as the pass mark.

Choices made while building it, for you to overrule:

- **Nothing on the page that is not built or not sourced.** Left out from the earlier drafts: "one
  number" to ring, calendar and guest-message links, one-off door codes, an app, the "three in four
  problems" statistic, what a Queenstown property earns, and any price comparison with the AA. "Who
  this is not for" says an owner who only wants emergency cover at their own home is better off with a
  home emergency plan, without naming a price.
- **The founding promises are the admin's own words** (More > Markets), shown word for word on the page,
  the card page and the email, so they can never drift apart.
- **Price list emails need your own domain in Resend.** With Resend's test sender the email is skipped
  and the leads page says so. The owner still sees the list on the thank-you page.

### Owed before Queenstown goes live

- **Founding billing.** The page promises founding members half price for three months (NZ$49.50 a
  month, then NZ$99) and that the NZ$99 deposit comes off their first bills. Billing today takes the
  deposit off the first month, up to one month's price, and charges full price after. Build a
  three-month 50% discount on the Stripe subscription for owners with a founding deposit, and carry any
  deposit left over into the next bills, or change the promise before anyone else pays. The go-live
  checklist shows this line until then (`foundingBillingLine` in `src/lib/leads/founding.ts`).
- **The weekly payout cycle** in "Facts that must not drift" below (everything closed Monday to Sunday
  lands the following Tuesday) is not built. The code pays each job after a 24-hour hold, and the
  tradie page says "about 5 to 6 working days after the job", which is what the code does.

---

## 2026-11-16 — Real prices researched (now loaded: see above)

*Done: the swap is made and the tests re-derived (entry above). Kept for the
reasoning.* `seed/menu-queenstown.proposed.json` held 59 researched jobs meant to
replace the placeholder menu.

Where the prices came from: Queenstown call-out plus first-hour rates as
advertised in November 2026. A local plumber or electrician charges a $90-130
call-out and $90-150 for the first hour, excluding GST. That is $207-322
including GST for an hour on site. The menu's typical $235 job sits in the lower
middle of that band.

That matters for the sales story. An earlier draft claimed the menu was priced
about 18% above market. It is not. That 18% was against the *national* average.
Against Queenstown the menu is at market. Nothing on a page or in an email
should say owners pay a premium for price certainty, because they don't.

Five items are priced off national averages rather than Queenstown quotes and
carry `needsLocalQuote: true`: `GD-01`, `PV-01`, `PV-02`, `PV-04`, `OD-03`.
Ring a local and confirm each one before an owner can book it.

### What the proposed file changes

| What | Live now | Proposed | Why |
| --- | --- | --- | --- |
| Jobs on the menu | 25 | 59 | The 25 missed most of what actually goes wrong in a short-stay house: winter work, compliance checks, outdoor and preventative jobs. |
| `urgentDollars` | 80 | 90 | A tradie dropping a booked job for a same-day call-out needs more than $80 to make it worth doing. |
| `afterHoursDollars` | 120 | 140 | Same reasoning, after 4:30pm and Saturdays. |
| `diagnosisFeeDollars` | 120 | 225 | $120 did not cover an hour on site at Queenstown rates. It was a loss on every off-menu job. |
| `diagnosisTradiePayoutDollars` | 102 | 190 | Holds the 15% fee on the new number. |
| `ownerApprovalAboveDollars` | 400 | 600 | At $400 the owner was being woken for ordinary jobs. $600 sits above almost every line on the menu, so an approval request means something unusual has been found. |
| `placeholderPrices` | `true` | `false` | |

The platform fee is unchanged: 15% of the owner price. Every owner price in the
proposed file is `payout / 0.85` rounded to the nearest $5, and the file's own
checks confirm no mismatches, no duplicate codes, and payout always below owner
price.

### The swap is a job, not a file copy — read this before doing it

`tests/global-setup.ts` seeds the test database from the live menu through
`seedMarkets`, so the money tests are built on the real prices. Overwriting the
menu turns 27 tests red in three files:

- `tests/unit/money-flow.test.ts` — 22 tests
- `tests/unit/cascade.test.ts` — 4 tests
- `tests/unit/demo-sample.test.ts` — 1 test

They fail for honest reasons. `HM-01`, which several fixtures log, goes from
$130 to $155. The $220 / $187 item the surcharge tests are built on
(`PL-01` today) is not $220 in the proposed menu. The surcharge and threshold
numbers are written into test *titles* as well as assertions — "the owner pays
NZ$80 more", "a quote over NZ$400 stops everything".

**Re-derive every number from the new prices. Do not paste in whatever the code
now returns.** These tests are the only independent check on the money path. A
test updated to match the output it is supposed to be checking is worse than no
test, and this is the one place in the app where that costs real money. The
arithmetic in them is written to be readable for exactly this reason
(`ownerTotalCents: 22000 + 8000 + 12000`) — keep that style, change the parts.

Also in the same commit:

- `tests/unit/config.test.ts` — the job-count range (20-30), the surcharge
  equality at line 99 and the $400 threshold at line 100 all pin the old values
- delete `seed/menu-queenstown.proposed.json` once it is the live file, so there
  is only ever one menu

`config/markets.ts` holds the same numbers as template defaults for a new
market. `seedMarkets` merges the seed file over the top, so Queenstown is
correct either way, but update the defaults too or the next market starts wrong.

---

## 2026-11-16 — The Priority tier is dead

There is one membership: Essential, $99 per property per month, 24-hour
response. Urgent response is an add-on the owner pays for, never an inclusion.

Priority was $149 for a 4-hour response, four urgent call-outs and four
quarterly checks. Delivering that costs about $68 a month against a $50
premium. It lost money on every customer who used what they paid for, and the
customers most likely to buy it are the ones most likely to use it.

*Done: removed from the config, the copy, the demo and the tests (entry above).*
**What had to change.** The tier was live in:

- `config/markets.ts` — the `priority` tier in `launchMarket.tiers`
- `src/lib/content.ts:26,66,69` — the `tier: "essential" | "priority"` union and the copy
- `src/lib/demo/sample.ts:68,199,210` — two demo properties on `tier: "priority"`
- `tests/unit/config.test.ts:23-41` — two tests require a Priority tier to exist and to cost more than Essential

Removing it means deleting the tier, narrowing the union, moving the demo
properties to `essential`, and replacing those two tests with ones that assert a
single tier.

A second tier may come back later. If it does it is priced off what it costs to
deliver, not off what looks good next to $99.

---

## Open specs — code changes the decisions need

These were decided but not built. Each one needs code, not a seed edit.

### 1. A third surcharge tier for Sundays and public holidays

$220, four-hour window, the whole surcharge to the tradie. Saturdays stay on
the after-hours rate.

No key exists for it. It needs:

- a field in the seed schema and in `src/lib/db/seed-core.ts` (see the
  `surcharges` block it reads around line 34 and merges around line 59)
- a column and a `Market` field alongside `afterHoursSurchargeCents` in
  `config/markets.ts`
- the window itself in whatever decides after-hours, so a Sunday is told apart
  from a Saturday
- a public holiday list per market. NZ holidays move. Southland and Otago
  anniversary days are regional and Queenstown observes Otago.

### 2. Urgent allowance per plan

`config/markets.ts:38-40` already has `urgentIncluded` and
`urgentIncludedPerMonth`, which is the right shape. Nothing sets them to
anything but off, which is correct for a single-tier Essential.

Keep the fields. If a tier ever includes urgent call-outs, the allowance is
four a *year*, not one a month. One a month costs about $30 a month to deliver
and would need a $50 premium to clear.

### 3. Two rates per job: routine and card

A tradie who books a job 24 hours ahead or more is paid the `routineRate`,
15-20% below the card rate. Same-day, urgent and after-hours work is always
paid the full `cardRate`.

The hard rule: **urgent work is never discounted.** A tradie on a discounted
urgent rate puts you last on a cold snap morning, which is exactly when the
response guarantee is being tested.

This is the lever that buys exclusivity. A $40 routine discount across 20 jobs
a month is $9,600 a year from one tradie. A $300 a month slot fee is $3,600.
The discount is worth 2.7 times the fee and is easier to sell, because the
tradie pays nothing up front and carries no ad spend. Pick one. Never both.

**Not ready to build.** It only pays off above roughly 60 properties. At 25
properties the network generates about 37 jobs a month spread across five
trades, so no single tradie sees enough volume for a discount to be worth
giving. Build the schema when the volume is in sight, not before.

### 4. Tradie volume floor

A tradie who takes fewer than 15 jobs a month reverts to the card rate. Same
timing as item 3 — it is meaningless until the volume exists.

### 5. Pre-authorise on accept, capture on close

**Built on 2026-11-23** (entry above), at the moment the job is sent out rather than when a tradie accepts:
a hold on the owner's card for the job's known price, captured when it is done, and a card that declines the
hold means the job is not offered.

### 6. Stripe Accounts v2 for tradie payout accounts (from 2026-11-21)

The Stripe library recommends Accounts v2, and Stripe's docs now point new Connect platforms there. HostFix
creates tradie accounts with the v1 Accounts API and `controller` properties (Express dashboard, platform pays
fees and carries losses), which still works. Moving needs: `createPayoutAccount` (and its prefill: v2 names
the category `configuration.merchant.mcc`), `payoutOnboardingUrl`, `payoutAccountStatus`, `payoutDashboardUrl`,
the webhook events for account changes, and a fresh sandbox run of `docs/STRIPE-TEST-CHECKLIST.md` section B.
What happens to tradie accounts already made with v1 is to be read in Stripe's docs at the time.

---

## Owner decisions still outstanding

Not mine to make and not the code's.

- **What a missed promise on a Portfolio property is worth.** Essential credits
  that month's membership for the property. A Portfolio property has no price
  of its own, and a twelfth of the retainer, a share per property or a flat
  amount are all possible. Until this is decided the app credits nothing
  automatically on a Portfolio property and puts "Missed window on a Portfolio
  property" in the queue for a person to decide and credit by hand.
- **GST: principal or agent.** Whether the platform charges owners $235 and
  pays a tradie $200 as a principal, or collects $235 on the tradie's behalf
  and keeps $35 as commission. It changes what goes on every invoice and what
  gets returned to IRD. Joe's accountant decides. Until then
  `pricesIncludeGst: true` means the owner price is GST-inclusive and nothing
  more is claimed.
- **Legal documents.** Terms, the privacy statement, the tradie agreement and
  the insurance position stay placeholders until a lawyer writes them. See
  `docs/LEGAL-TODO.md`. The access-release design matters here: the platform
  hands out street addresses and door codes to houses that may have guests
  inside. Police vetting of tradies is not optional.

---

## Facts that must not drift

Things that have already been got wrong once.

- **Tradie payment timing.** Stripe holds New Zealand card money about four
  working days, and a payout takes another one or two. Money lands five to
  eight days out. Never promise 48 hours. The cycle is weekly: everything
  closed Monday to Sunday lands the following Tuesday. Predictable beats fast
  when the alternative is a 30-day invoice.
  `payoutArrival` in `config/markets.ts` is the single source of truth, and a
  test fails if "48 hours" reappears on the tradie page.
- **The competitor is scope, not price.** AA Home Response Plus is $209 a year
  against $1,188 for Essential. The answer is never that AA is worse value. It
  is that AA covers an emergency at your own home during business hours and
  does not send a tradie to a house with a guest in it on a Sunday. If an
  owner only wants emergency cover, AA is the better buy and the page says so.
- **SMS.** New Zealand has no alphanumeric sender IDs. A short code takes five
  to six weeks to provision with any provider, URL whitelisting is mandatory,
  and Twilio requires "Reply to this SMS will be charged" in every message.
  None of that blocks the first 20-30 jobs a month, which can run on a personal
  phone and web push.
- **Nothing is proven yet.** There are no paying owners. Every number in this
  file is a cost or a rate, not a demand signal. The demand test comes first.
