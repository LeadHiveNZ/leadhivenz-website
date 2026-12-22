# LeadHive Partner Portal

A phone-first portal each LeadHive partner (plumber, sparky, handyman…) logs into to see
their leads, listen to call recordings, read Joe's monthly notes and tag what happened with
each lead. Joe uploads one Nimbata CSV per partner per month, pastes the notes, hits publish.

Same setup as The Tipsy Tui: **Supabase** holds the logins, data and files, **Netlify** hosts
the app, the code lives in this repo. No Lovable credits, no per-use cost.

```
portal/
  app/                          ← the live app (Netlify base directory)
    public/                     static site: index.html, app.js, demo-data.js, config.js, icons, manifest
    netlify/functions/          server bits: enquiry webhook, partner login creation, publish email
    supabase/schema.sql         tables, row level security, triggers, views, storage buckets
    supabase/seed-demo.sql      demo partner (Mike's Plumbing) for sales calls
    netlify.toml, package.json  Netlify config + the one server dependency
    scripts/make-seed.js        regenerates seed-demo.sql from demo-data.js
  leadhive-portal-master.html   the original design prototype (kept as the design record)
  screens/                      rendered previews: 01–15 prototype, live-* the real app in demo mode
```

## Try it now (no setup)

Open `app/public/index.html` through any static server, or once deployed add `?demo` to the
URL. Demo logins: partner `mike@mikesplumbing.co.nz` / `demo`, admin `hello@leadhivenz.com` / `admin`.
Demo mode never touches the real database, so it's safe to show prospects on the live domain.

## Go live (about 15 minutes)

### 1. Supabase (free tier is plenty)
1. supabase.com → New project → name it `leadhive-portal`, region Sydney. Save the DB password.
2. SQL editor → paste all of `app/supabase/schema.sql` → Run. (Safe to re-run later.)
3. Optional: paste `app/supabase/seed-demo.sql` → Run, for the demo partner. It sits in its own
   "Demo account" section on the Partners page and is kept out of Billing, Slots, the partner
   counts and "Upload data for every partner", so it never looks like a real partner or takes
   real calls. Log in as demo@leadhivenz.com to show prospects the portal.
4. Authentication → Providers → Email → turn **off** "Confirm email" (partners log in straight
   away with the password you set them).
5. Authentication → URL configuration → Site URL = the portal's address (the `*.netlify.app` one,
   or `https://portal.leadhivenz.com` once connected), and add `<that address>/*` to Redirect URLs.
6. Project Settings → API: copy the **Project URL** and the **anon public** key into
   `app/public/config.js`. Copy the **service_role** key for Netlify (step 2). Never put the
   service_role key in config.js or send it anywhere.

### 2. Netlify
1. Add new site → Import from GitHub → this repo, branch `main`.
2. Build settings: **Base directory** `portal/app`, build command empty, publish directory `public`.
   (`portal/app/netlify.toml` sets the functions folder and the `/api/*` routes.)
3. Environment variables:
   - `SUPABASE_URL` = the Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = the service_role key
   - `RESEND_API_KEY` = your Resend key (for the "your results are in" email)
   - `RESEND_FROM_EMAIL` = `LeadHive <hello@leadhivenz.com>` (once the domain is verified in Resend)
   - `PORTAL_URL` (optional) = the portal's address; links otherwise follow the address the portal is open on
4. Deploy. Optional: Site configuration → Change site name (e.g. `leadhive-portal.netlify.app`), or
   Domain management → add `portal.leadhivenz.com`, which needs the TXT + CNAME records Netlify shows,
   added where leadhivenz.com's DNS lives (Squarespace → Domains). The portal works either way.

### 3. You become the admin
Open the portal → "First time here? Set up your login" → sign up as **hello@leadhivenz.com**.
That email is made admin automatically (see `handle_new_user` in the schema). Anyone else who
signs up becomes a partner only if a client row with their email exists.

### 4. Add a partner
**Several at once:** Admin → *Add several partners at once* → drop a partner list (CSV: Business,
First name, Last name, Email, Phone, Region, Niche, Country, Package, Monthly fee, Start date, Last
day, Why finished; optional Initials, Password, Start hint, End hint). Type the dates on each card,
check the summary, press **Create N partners**. Initials default to first + last initial (first +
trade if there's no last name); passwords default to first name + region + trade in lower case.
Partners with a last day become past partners without a login, partners in the same region and
trade are linked in date order for "before you" history, and re-running the same list updates
rather than duplicates. **Copy all login messages** gives you every login text at once.

**One at a time:**
Admin → + New partner → fill in the business, plan and their email, type a password →
"Create partner + login". Tap "Copy login message" and text it to them. Done.
(Creating the login goes through `/api/create-login`, which needs the Netlify env vars above.)

## Loading everyone's history at once

Admin → **Upload data for every partner** → drop every Nimbata export and web-enquiry file together
(one export per Nimbata project, or one big all-time export). Each file, or each value of a column
such as Tracking Number Name / Project / Campaign / landing page, is matched to a landing page
(region + trade); a file with Region and Trade columns matches exactly. Unrecognised groups wait for
you to pick the landing page or skip them.

Every call and enquiry then goes to the partner who held that landing page on that date, from the
start dates and last days in Settings, so an all-time Hamilton Electrician export splits between
Lachlan and Luke by itself. Leads in a period with no partner (before the first, between two, or
after the last) are listed with their dates and not given to anyone; fix a partner's dates and drop
the files again if a gap looks wrong. **Create a report for every finished month** publishes an
auto-written report for current partners' months that have no report yet, and refreshes reports
the portal wrote earlier; anything you wrote yourself is never touched. Re-importing the same
files refreshes rows instead of duplicating them.

**One project holding several partners.** Early on every region sat under one Nimbata project
("New Plymouth"). When the Destination Name / Destination column shows a group's calls going to
partners on different landing pages, the group is split by who answered ("New Plymouth → Local
Plumber", "New Plymouth → Jamie Plumbgenix" …) and each part is matched on its own, by business
name, mobile, or first name. A call with no destination follows whoever its tracking number
usually rang.

**Left out automatically**: Nimbata's blocked spam numbers, outbound calls, test calls from your
own phone (`joe.phone` in `config.js`), and calls that never rang through to anyone (no
destination and not answered). Each file shows how many it left out.

## Monthly routine (about 5 minutes per partner)

1. Nimbata → Call log → filter the partner's project + the month → Export CSV.
2. Admin → Upload month → pick partner + month → drop the CSV. Check the "Looks good" chip,
   missed %, average call, recordings count.
3. Tap **Copy summary for Claude**, paste it into Claude with the Google Ads spend. Claude
   returns the 2–3 sentence summary and three "What I'm changing" points.
4. Paste them in, type the ad spend (admin only), attach the PDF from the lead-report skill if
   you made one, **Publish to partner**. They get an email and it's live in their portal.

Upload as often as you like (weekly, fortnightly, month end): each upload **adds** calls that
aren't in the portal yet and **refreshes** the ones that are, matched by Nimbata call id or
caller + time, and never touches the partner's tags. Mid-month, tap **Save draft**: the calls
show up for the partner straight away under "this month so far", the notes stay hidden until
you publish. Tick "Replace the month" only when you want calls that aren't in the file removed.

## Who sees what

| Screen   | Partner                                                                      | Admin extra                                   |
|----------|------------------------------------------------------------------------------|-----------------------------------------------|
| Home     | leads vs plan, calls / web / answered / missed / avg call, note from Joe, leads by month and week, latest leads | "View as" any partner |
| Leads    | every call + web enquiry, filters (to tag, missed, web, recorded, won)       | same                                          |
| Lead     | caller, call back / text, recording player, Joe's note, outcome tagging      | edit Joe's note, attach a recording file      |
| Reports  | one report per published month: stats, ROI card, summary, 3 changes, PDF    | drafts                                        |
| Account  | plan, fee, next invoice, contact Joe, add-to-home-screen                     |                                               |
| Admin    |                                                                              | partners list, upload month, settings & login, margin per month, enquiry webhook key |

Partners never see Google Ads spend unless the per-partner toggle is on (it lives in an
admin-only table), and they never see a cost per lead at all: the portal shows them the
value of their leads, what they've confirmed won, and their return, nothing that invites a
price conversation.
Partners can only change the outcome, job value and note on their own leads (enforced in the
database, not just the UI). Recordings and PDFs are private files served by short-lived links.

## CSV format (Nimbata export)

Headers are matched loosely (case and spaces ignored). Nimbata exports its times in UTC (its
busiest hour reads 22:00, which is 11am in NZ), so a Nimbata file is read as UTC and every call is
filed under the partner's own day and month. Other files are read in the partner's time zone. The
upload screens decide per file by checking which reading puts the calls in working hours, and the
bulk upload lets you override it ("Times in this file").

| Field      | Accepted headers                                              | Notes                                     |
|------------|---------------------------------------------------------------|-------------------------------------------|
| Date/time  | Date + Time, or Date/Time, Start time, Timestamp               | dd/mm/yyyy, optional am/pm, or ISO        |
| Caller     | Caller, Caller ID, Caller Number, From, Phone                  |                                           |
| Duration   | Call Duration, Duration, Talk time                             | seconds, m:ss, h:mm:ss or "2m 34s"        |
| Outcome    | Outcome, Status, Disposition                                   | answered / missed (NOT_ANSWERED, no answer, busy) / voicemail; BLOCKED rows are left out; if missing, answered when ≥ 20s |
| Recording  | Recording, Recording URL                                       | a link; if Nimbata links need a login, attach the file on the lead instead |
| Summary    | Summary, AI Summary, Call Summary, Description                 | the AI call summary; shown to the partner on the lead and as the one-liner in the list |
| Value      | Value, Lead Value, Estimate, Job Value                         | your estimate for that job, shown as "Est." on the lead |
| Who answered | Destination Name, Destination                                | splits a project shared by several partners; no destination + not answered = never rang through, left out |
| Optional   | Tracking Number, Source, Campaign, Keyword, City, Call ID, Notes, Direction | kept in `raw`; outbound calls are left out |

A file that spans several months is split automatically ("Import every month in this file"
is on by default when more than one month is detected). A partner who has been running for
five months can be loaded from one export.

**Backdating a new partner in one go.** Creating a partner takes you straight to their upload
screen. Drop their Nimbata export (and web-enquiries CSV) covering every month so far and a
**Create a report for every month** card appears: one tap imports everything and publishes a
report for each finished month (leads, calls, web enquiries, week-by-week split, and a summary
written from the numbers). The month picked at the top uses your notes if you wrote them; the
current month stays as "this month so far"; months that already have a report are left alone;
no emails go out. Edit any month's notes afterwards from the partner's page.

**Start date.** Set it on the new-partner form or right on the upload screen. Anything before it
is left out on upload, so a previous partner's calls never land on the new one. If everything in
the file is earlier than the start date, the upload screen offers to start from the first lead.

### Web enquiries by CSV

Until a landing page has the webhook, its enquiries arrive as emails. Drop a CSV with
`Date, Name, Phone, Suburb, Message, Urgent, Page` into the second zone on the upload screen;
every month in it is imported and re-uploads are matched on phone + time. Claude can screen
the enquiry emails in hello@leadhivenz.com and produce that CSV per partner.

## Website enquiries land live

Each partner has a webhook key (Admin → partner → Settings, or "Enquiry webhook" copies it).
In the landing page's `src/routes/api/public/enquiry.ts` (Lovable), after the Resend email:

```ts
await fetch("https://portal.leadhivenz.com/api/enquiry", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-leadhive-key": process.env["LEADHIVE_PORTAL_KEY"]! },
  body: JSON.stringify({ name, phone, suburb, issue, isUrgent, page }),
}).catch(() => {});
```

and set `LEADHIVE_PORTAL_KEY` in that Lovable project's secrets to the partner's key. (That edit
is one small Lovable message per landing page; do it when you next touch the page.)

## Calls from LeadHive's own numbers land live

Partners on LeadHive's own tracking numbers (the Twilio set-up, not Nimbata) need no CSV. The portal
collects their finished calls by itself:

- every 5 minutes (`calls-pull`, the schedule is in `netlify.toml`), and
- within seconds of a call, when the phone side nudges `POST /api/calls-sync` as a recording or an AI
  summary becomes ready.

A call shows up when it ends. Its recording, AI summary and job estimate are filled in a minute or two
later. Each call is known by its id (kept in `calls.nimbata_call_id`), so it is never added twice, and a
later CSV upload that holds the same call updates it instead of doubling it. What a partner tagged, and
anything Joe typed over the summary or estimate, is never overwritten.

Switch it on once:

1. Supabase → SQL editor → paste `app/supabase/add-own-calls.sql` → Run. It lets the portal's own server
   code fill in a call after it was added. Partners' limits do not change.
2. On the phone side run `npm run portal-link`. It makes `partner-portal-setup.txt` with two values.
3. Netlify → Environment variables → add `LEADHIVE_CALLS_FEED` and `LEADHIVE_CALLS_KEY` from that file,
   then trigger a deploy.
4. On the phone side, each client carries `portal_client_id` in its settings: the long id at the end of
   the address when you open that partner in the portal. Clients without one stay out of the portal.

Until step 3 is done the new code does nothing. If step 1 is skipped, new calls still arrive but their
summaries are not filled in, and the function log says to run the file.

Only active partners take calls, the same rule as the enquiry webhook. Enquiry forms are not part of
this: they already arrive through `/api/enquiry`.

### The safety net for those calls

`calls-safety` runs by itself every 15 minutes (the schedule is in `netlify.toml`). It needs no new
set-up: it uses the same two variables as the call feed, and does nothing without them.

- **Watch.** Every run asks the phone side to check itself: Twilio's own call log against what was
  saved (a missed call is put back there and then; the last 6 hours on every run, 3 days each hour,
  14 days four times a day), the numbers, the balance, and whether Google Ads is still collecting. Anything wrong is emailed to Joe through Resend: at once, then once a day while it
  lasts, and once more when everything is back to normal. If the phone side does not answer at all,
  that is emailed as urgent, because calls may be failing.
- **Second copy.** The first run of each hour collects every call and form in full, for every client
  (linked to a partner or not), and files them in a private Supabase Storage bucket called
  `own-calls-backup`: `calls/YYYY-MM-DD.json`, `forms/YYYY-MM.json`, and `state.json` for its own
  notes. The bucket is made by the function the first time, private, and it refuses to use it if it
  has been made public. A call in the copy is never removed, and a call that comes back without its
  summary or transcript keeps the one the copy has. Four times a day the copy looks back 45 days
  instead of 3. Recordings (the audio) are not copied; they stay on Twilio.

The copy never touches the tables partners see, and no partner can read the bucket.

Emails go to `LEADHIVE_ALERT_EMAIL` if it is set, otherwise to `REPLY_TO_EMAIL`. They need
`RESEND_API_KEY`, the same one the portal's other emails use. Without it the checks and the copy still
run, and the function log says what the email would have said.

Run it by hand: `POST /api/calls-sync` with the `x-leadhive-key` header and the body
`{"safety": true}` (add `"deep": true` for 45 days). The answer has counts only. With
`{"safety": true, "test_email": true}` it only sends Joe a test email, which proves the alerts can reach him.

Checks: `node scripts/test-calls-safety.js` (nothing leaves the computer).

## Billing and slots (admin only)

**One-off setup:** Supabase → SQL Editor → paste all of `app/supabase/add-billing.sql` (Raw view) →
Run. Until then the portal works as before and the Billing page says the update is needed.

**Billing** (tab, and the Overdue / Invoices due tiles on the Partners page). Every partner is invoiced
monthly from their billing start: Month 1 on that day, Month 2 a month later, each due on its first
day. Billing start is the partner's start date unless you set another one in Settings (e.g. billing
began after a free trial), where the setup fee (added to Month 1) and an extra monthly charge such as
"Website $50" live too.

**GST:** invoices dated on or after the registration day in `config.js` (`gstFrom`, NZ 28 Sep 2026)
add GST (15% NZ, 10% AU); earlier invoices have none. A partner still on an old flat-price contract
gets "Old flat-price contract: last day" in Settings: invoices up to that day are the fee and nothing
more (GST included), and GST is added after it.

- **First visit:** a one-time list marks old invoices paid. Untick anyone who still owes money.
  Current partners keep their latest invoice open; past partners are cleared completely.
- **Mark paid** on any due or late month records the date and amount. The same form has **Not owed:
  waive**, for a month they gave notice on, one you extended or cancelled, or one you under-delivered
  on; it stops counting as overdue and shows as waived. "Undo" for both is under Every month on the
  partner's page.
- **Extend a month** (lead target missed): pick the month and the extra days (3, 7, 14 or any number)
  and a reason. That month runs longer and every later invoice moves back by the same days. Each
  extension is listed on the partner's card with its reason and date, and can be removed. A month that
  finished under target shows "Extend it". The partner's Account page shows the moved invoice date;
  the reasons stay with you.
- **Upload a billing file** (bottom of the Billing page): a CSV with one row per invoice, with columns
  `Partner, Invoice date, Status (Paid / Waived), Paid on, Amount, Note`. Ask Claude to build one from
  your bank statements. Each row lands on the partner's billing month that starts nearest its invoice
  date (within 20 days), so it follows your own billing dates. The preview shows every row, lets you
  pick the partner for a name it doesn't recognise, and saves nothing until you press Apply. A row
  replaces whatever that month had before.
- Lead counts per billing month come from the data you've uploaded.

**Slots** (tab): every region and trade, grouped like Plumbers / Electricians / Handyman / builder.
Lines that have had a partner appear by themselves: filled ones show the partner, start date and next
invoice; open ones show how long they've been open and how many leads the last partner was getting
(your pitch). **Fill** opens the new-partner form with the region, trade and "takes over from" already
set. **Hide** drops a line you no longer sell; **Add a slot** adds one that's never had a partner
(e.g. a roofer line).

## Won / Lost tagging = the ROI engine

Every lead row has **Won**, **Lost** and **Ongoing** buttons. Won opens a value box prefilled with your
estimate (the CSV "Value" column, or the partner's average job value from Settings); the
partner overwrites it with the real number. Ongoing keeps the lead in play (the Won/Lost
buttons stay on it until it lands). The home screen and report then show
*estimated value of leads* vs *confirmed won* and the partner's return on their own numbers
("4.4x"). Lead detail has New / Ongoing / Won / Lost. **"Not a lead" and "Spam" are admin-only** (set
from the admin box on a lead): partners never get a button that argues for a refund, and the
database refuses the value from a partner login.
Use the return in every renewal and upsell conversation, feed your own "not a lead" and
"spam" flags back into negative keywords, and make tagging a two-minute ritual on the
monthly check-in call.

## Replacing a partner in a region

Sign the new one, then Admin → **+ New partner** → in "Replacing a past partner?" pick who
they take over from. Their region, trade and plan are copied in, and the old partner's
enquiry connection moves across, so the landing page keeps posting enquiries without any
change to it. Then: set the new partner's mobile, email and password, create the login, and
in Nimbata change the tracking number's forwarding to the new mobile. Next upload, pick the
new partner. The old partner's history stays on their own record under Past partners.

**Adding a previous partner who's already finished** (e.g. Lachlan before Luke in Hamilton):
1. **+ New partner** → business, region, plan, and their **start date** → switch on **Already
   finished with LeadHive** → **Last day with LeadHive**, why they finished, and **Replaced by**
   (the current partner). No login is created. **Add past partner** takes you to their upload screen.
2. Drop the Nimbata export and web-enquiries CSV. Only leads between their start date and last day
   are kept; anything after (the next partner's calls) is left out automatically, and the note says
   how many. Tap **Import N leads**.
3. The current partner now sees those months as "before you" totals. Their dates can be changed
   later in the past partner's Settings or on their upload screen.

If you skipped "Replaced by", open the current partner → Settings → **Took over from**.

The new partner sees the region's track record as **totals only**: leads, calls, web
enquiries and answer rate per month from before they joined (lighter bars on their chart, and
a "before you" list under Reports). They never see the previous partner's callers,
recordings, summaries, tags or job values; that stays private to the old partner's record.

## When a partner leaves

Admin → partner → Settings → **Partner is leaving…** → pick a reason (price, capacity, lead
quality, in-house, seasonal, other) and a note → **Pause their portal**. Their login shows a
"paused" screen, their enquiry webhook stops accepting, and everything (calls, recordings,
tags, reports) is kept. They move to **Past partners** at the bottom of the admin list with
the reason. Open them and tap **Reactivate partner** to switch it all back on in one tap.
**Deleting instead** (test records, or a partner set up wrong): Settings → *Delete this partner
permanently…* → type the business name. Removes their calls, recordings, enquiries, reports and
ad spend for good. Their login stays but is unlinked, and re-links if you create a partner with
the same email. For a real departure, pause instead so the history survives.

The admin list also shows when each partner last opened the portal; two weeks without
opening it is your early warning.

## If something goes wrong

- **Supabase SQL editor says "syntax error" partway through the schema**: the paste was cut short.
  Copy the file from its Raw view (or GitHub's "Copy raw file" button), not by highlighting it.
- **Netlify build fails with "Secrets scanning found secrets"**: `netlify.toml` already lists the
  public values in `SECRETS_SCAN_OMIT_KEYS`; never commit the service role or Resend API key.
- **"login not created: couldn't reach the server"** on an `http://` address: open the
  `https://` address. Netlify redirects server calls to https and the browser blocks that redirect.
- **"login not created: Admin login required"**: in Netlify, `SUPABASE_URL` must be exactly
  `https://<project>.supabase.co` (no `/rest/v1/`) and `SUPABASE_SERVICE_ROLE_KEY` must be the
  service_role key. Trigger a new deploy after changing either.

- **Call times 12 to 13 hours out, or missed calls showing as answered** (anything uploaded before
  October 2026): open Supabase → SQL Editor, paste all of `app/supabase/fix-nimbata-times.sql`
  (Raw view) and Run. It moves every Nimbata call to its real time and month, marks NOT_ANSWERED
  calls as missed, and removes blocked spam, your test calls and calls that never rang through.
  Running it twice changes nothing. Then drop your all-time Nimbata export into **Upload data for
  every partner** again: it fills in anything the old reading put with the wrong partner and
  refreshes the auto-written reports.

## Changing things later

- Joe's phone / WhatsApp / email: `app/public/config.js`.
- Copy and layout: `app/public/app.js` (one file, screens are named `renderHome`, `renderLeads`…).
- Database: edit `app/supabase/schema.sql` and re-run it (it's written to be re-runnable).
- Tested locally: the schema and its security rules have an automated test
  (`su postgres -c "psql -d lh_test -f rls_test.sql"` in the dev session) covering admin,
  partner and stranger sessions; the app has a browser test in demo mode.
