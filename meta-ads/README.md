# Meta ads playbook: what worked, what didn't, and how to rebuild

Source: Windsor read of the old ad account **2069841593323757** ("Joe Ingram"), last 90 days
(31 Aug – 28 Nov 2026), plus the area-check emails in Gmail. The account was **closed** when its
time zone was changed from Los Angeles to Auckland; Meta created a new account,
**980467938118272** (Pacific/Auckland, NZD), which is empty. The business account is also
restricted (banner in Ads Manager); nothing can run until that review clears.

Total spend in 90 days: **$5,086 NZD**. Pixel: `2212898842912576`. LeadHive Facebook page:
`1232945516571020`. The Tipsy Tui page: `661637933700070`. Content Hive page: `1264700826728952`.

## Scoreboard

| Campaign | Spend | Results | Cost each | Verdict |
|---|---|---|---|---|
| Handyman partner, Instant Form (31 Aug – 1 Oct) | $305 | 120 leads | $2.54 | **Winner** |
| Handyman partner, website (20 Oct – 24 Nov), "Joe video v2" | $258 | 85 area checks | $3.04 | **Winner** |
| HostFix Tradies, QT + Wānaka + Cromwell (Ad 4) | $20 | 6 sign-ups | $3.36 | **Winner** |
| Electrician partner, Instant Form (31 Aug – 1 Oct) | $260 | 54 leads | $4.81 | **Winner** |
| Plumber partner, Instant Form (22 Sep – 1 Oct) | $89 | 15 leads | $5.94 | Good |
| The Tipsy Tui, Messenger lead form | $322 | 35 leads | $9.20 | Good |
| Sparky partner, website, "edited cut" | $172 | 18 area checks | $9.54 | Good |
| Tradie AI Workshop (Video C "$1k anchor" did most of it) | $1,757 | 42 tickets, $2,400 | ROAS 1.37 | Profitable, only for live events |
| Sparky partner, website, "raw cut" | $172 | 9 area checks | $19.06 | Drop (edited cut is 2x better) |
| Tradie Website $500 NZ, "Video v2 short" | $380 | 19 leads | $20.00 | Only if website sales close |
| HostFix Queenstown owners, Founding partners LEADS | $178 | 8 leads | $22.30 | OK, owners are a harder sell |
| Tradie Website $500 AU | $212 | 7 leads | $30.22 | **Loser** |
| HostFix Waitlist Ad 5 (NZ excl. QT) | $44 | 1 lead | $44 | **Loser**, leads outside service area |
| Content Hive (Melbourne) | $199 | 5 leads | $39.89 | **Loser** (CTA was set to "Book travel") |
| HostFix Launch LEADS, owners QT + Wānaka | $100 | 2 leads | $49.98 | **Loser** |
| HostFix Launch Ads 1–4 + Founding partners, **Traffic objective** | $114 | 0 leads | – | **Loser**: Traffic objective buys clicks, not leads |
| Workshop Recording, NZ + AU | $221 | 1 sale ($50) | $221 | **Loser** |
| Workshop retargeting, Video D, stills | $129 | 0 sales | – | **Loser** |

## The winning formula (tradie partner recruitment)

1. **Objective:** Leads (`OUTCOME_LEADS`). Never Traffic.
2. **Optimisation:** either Meta Instant Form (`QUALITY_LEAD`, destination `ON_AD`) or the website
   area-check form (`OFFSITE_CONVERSIONS` on pixel event `LEAD`, destination website). Instant Forms
   were cheaper per lead; the website version produced the sign-ups that became clients (Duncan,
   Keystone Homes, Steve King, Philsbuilder, TDS Builders, SGS, Craig Otway, H Painting).
3. **Budget:** $5–10 a day per trade, campaign budget, lowest cost. Small is enough in NZ.
4. **Audience:** age 25–65, Advantage+ audience on, cities with a 25-mile radius plus regions.
   **Target open areas only, exclude taken ones.** The last sparky campaign was aimed at
   Wellington / Hamilton / Christchurch and the last handyman one at Tauranga / Hamilton / Dunedin /
   Hawke's Bay, all of which are now sold, so 62% of recent sign-ups were for taken areas.
5. **Creative:** Joe talking to camera. The edited cut beat the raw cut 2 to 1.
6. **Hook and copy:** "Tired of chasing quotes that go nowhere?" + "Only 1 [trade] per region" +
   "Is your region still open? Tap below…". CTA "Learn more" (website) or "See details" (form).
7. **Fatigue:** NZ audiences burn out fast (52 → 29 → 5 sign-ups a week). Refresh the video every
   2–3 weeks.
8. **Follow-up:** area checks go to the closer within 15 minutes. 81 October sign-ups were never
   forwarded.

### Winning copy: handyman (website, $3.04 per area check)

> Handymen: tired of chasing quotes that go nowhere?
>
> I run Google Ads that put ONE handyman at the top of Google the moment someone in your area needs a
> job done. They tap. Your phone rings. No competing with 5 other handymen on Builderscrack for the
> same job.
>
> ✅ Exclusive: only 1 handyman per region
> ✅ Inbound calls from people who need the work done now, not quote-shoppers
> ✅ Your own landing page + call tracking, ads live within 24 hours
>
> Is your region still open? Tap below, leave your number and your region, and I'll personally give
> you a call to tell you straight.

Headline: **Only 1 Handyman Per Region** · CTA: Learn more ·
Link: `https://leadhivenz.com/handymen?utm_source=facebook&utm_medium=paid_social&utm_campaign=handyman-partner-nz&utm_content=video-v2`

### Winning copy: sparky (website, edited cut, $9.54 per area check)

Same structure as handyman, with "Sparkies", "ONE electrician", "needs a sparky right now",
"Nobody else gets that lead", "only 1 electrician per region", "people who need a sparky today".
Headline: **Only 1 Sparky Per Region** · CTA: Learn more ·
Link: `https://leadhivenz.com/sparkies?utm_source=facebook&utm_medium=paid_social&utm_campaign=sparky-partner-nz&utm_content=video-edited`

### Winning copy: Instant Form version (handyman $2.54, electrician $4.81, plumber $5.94)

> Tired of chasing quotes that go nowhere? We send exclusive, ready-to-work leads straight to your
> phone — no competing with 5 other [handymen / Sparkies / Plumbers] for the same job. Only 1 spot
> per region. Tap below to check if yours is open.

Headline: **Only 1 [Handyman / Electrician / Plumber] Per Region** · CTA: See details.

### HostFix tradies (Ad 4, $3.36 per sign-up)

Custom 25 km radius around Queenstown, Wānaka and Cromwell, age 18–65, Advantage+ audience off,
pixel `LEAD`, link `https://hostfix.co.nz/tradies?utm_source=facebook&utm_campaign=launch&utm_content=ad4-tradies`,
CTA Sign up. Copy starts "Plumbers, sparkies, handymen, cleaners + any other trades in Queenstown and
Wānaka 👋" (full text in `rebuild-spec.json`).

## Rebuild plan for the new account (980467938118272)

See `rebuild-spec.json` for exact parameters. Everything is created **paused**.

Before it can run:
1. The business account restriction must be lifted (review or Meta chat support).
2. Windsor must be connected to **both** ad accounts (old for history, new for building).
3. Videos: the new account can't use the old account's video IDs. Re-upload from a public link
   (Google Drive "anyone with the link" or Dropbox) with Windsor `create_ad_video`, or re-upload in
   Ads Manager. Needed: handyman "Joe video v2", sparky "edited cut", HostFix "Ad 4 tradies",
   The Tipsy Tui video.
4. Confirm the open-area lists below with Joe before launch, and update the Open Areas page
   (Christchurch Electrician and Tauranga Handyman are shown wrongly; Manawatū Handyman is missing).

Open areas used in the spec (confirm first):
- **Handyman:** Palmerston North (Manawatū), New Plymouth (Taranaki), Invercargill (Southland),
  Dunedin (Otago), Nelson, Gisborne, Marlborough, West Coast.
- **Sparky:** Northland, Hawke's Bay (Napier), Gisborne, New Plymouth, Nelson, Dunedin, Invercargill,
  plus Auckland outside South Auckland **only if** the Auckland Electrician spot is confirmed open.

### Built in the new account (29 Nov 2026, all paused)

| Campaign | Campaign ID | Ad set ID | Budget | Ad |
|---|---|---|---|---|
| LeadHive \| Handyman Partners \| Open regions | 120252059969580026 | 120252059971160026 | $10/day (campaign) | 120252059984730026 "Handymen - Joe video v2" |
| LeadHive \| Sparky Partners \| Open regions | 120252059970060026 | 120252059972470026 | $10/day (campaign) | 120252060024450026 "Sparkies - Joe video (edited cut)" |
| HostFix \| Tradies LEADS \| QT + Wanaka + Cromwell (Ad 4) | 120252059974030026 | 120252059974630026 | $20/day (ad set) | waiting on HostFix page access |
| HostFix \| Owners + Property Managers LEADS \| QT + Wanaka | 120252060087470026 | 120252060089030026 | $20/day (ad set) | waiting on HostFix page access |

**Pixel problem (30 Nov 2026):** the website-form ads above show "Unassociated pixel": ad account
980467938118272 has no access to pixel 2212898842912576 (it belongs to the old/restricted business).
Fix = share the pixel with this ad account in the pixel owner's Business Settings (Joe only).
Workaround built: Instant Form versions that need no pixel (cheapest format historically).

| Campaign | Campaign ID | Ad set ID | Ad ID | Form |
|---|---|---|---|---|
| LeadHive \| Handyman Partners \| Instant Form \| Open regions ($10/day) | 120252060165540026 | 120252060167380026 | 120252060169040026 | 1473330854891332 "Handyman area check (Dec 2026)" |
| LeadHive \| Sparky Partners \| Instant Form \| Open regions ($10/day) | 120252060166000026 | 120252060168050026 | 120252060169390026 | 1946449153008246 "Sparky area check (Dec 2026)" |

Forms: Higher-intent review on, name / phone / email / business name / region (open regions + "Somewhere
else"), end screen links to leadhivenz.com/how-it-works. Leads reach Joe through Make scenario 7552650
"LeadHive: Meta lead → 2-minute follow-up" (email alert + Pipedrive lead + 2-minute call task + holding
email), whose Facebook connection 11186457 expired on 22 Nov 2026 and must be reauthorised in Make.
When the Instant Form campaigns go live, pause the pixel campaigns (or they double the spend once the
pixel is shared).

**Live 30 Nov 2026:** Joe no longer uses Make, so form leads are read in Meta Business Suite → Leads
Center. Instant Form campaigns enabled; pixel campaigns (120252059969580026, 120252059970060026)
paused. The Tipsy Tui rebuilt as a Click-to-Messenger ad (enquiries go to the Tipsy Tui page inbox):
campaign 120252060172570026 (OUTCOME_ENGAGEMENT, $10/day), ad set 120252060172730026 (Canterbury towns,
24–65, CONVERSATIONS), ad 120252060174720026 (old video 1005955888818396 reused, original copy),
enabled.

**HostFix live 30 Nov 2026 (Instant Forms, page 1492790063909463).** The real HostFix Page ID is
**1492790063909463**; the profile link ID 61596524465533 does not work with the ads API.
Forms: owners + PMs 1453411729770551 (role, properties, town), tradies 28761954326815877 (trade, area).
- Owners + PMs campaign 120252060087470026, ad set 120252060270760026 ($20/day, QT + Wānaka 25 km incl.
  frequently-in, 30–65), ads: Founding 120252060275290026, Airbnb owners 120252060275640026, Changeover
  120252060276180026, Price list 120252060277100026, Property managers 120252060277280026, Animated
  120252060278290026. **Enabled.**
- Tradies campaign 120252059974030026, ad set 120252060271090026 ($20/day, QT + Wānaka + Cromwell 25 km),
  ad 120252060278690026. **Enabled.**
- Waitlist campaign 120252060271930026, ad set 120252060273390026 ($10/day, NZ excl. QT lakes), ad
  120252060279260026. **Paused** (previous version brought out-of-area leads at $32–44).
The old pixel-based HostFix ad sets (120252060089030026, 120252059974630026) were deleted.

**Back on the landing pages (30 Nov 2026).** Joe prefers leads to go through his own landing pages
(form → email, same as before), not Instant Forms. He created a new pixel **1592643136002904**
in the Joe Ingram business, so this ad account owns it. Both sites now load both pixels:
`fbq('init','2212898842912576')` + `fbq('init','1592643136002904')`, and the existing
`fbq('track','Lead')` calls on form submit fire to both.
- hostfix.co.nz: `src/routes/__root.tsx` in Lovable project a885afbb…, live and checked (/ and /tradies).
- leadhivenz.com: `index.html` in Lovable project ec2c7f2f…, live and checked (/handymen, /sparkies).
  Gotcha: the build pre-renders every page (`scripts/prerender.mjs`) and needs `<div id="root">…</div>`
  to be followed directly by `</body>`. Anything placed between them makes the build fail silently and
  the old site stays up. The noscript pixel tag now sits directly after `<body>` (commit 86d83d4).
- LeadHive switched 30 Nov 2026: landing-page ad sets enabled, Instant Form campaigns
  120252060165540026 and 120252060166000026 **paused**.

New landing-page ad sets (pixel 1592643136002904, event LEAD; same targeting, copy and videos as above):

| Ad set | ID | Budget | Ads | Link | Status |
|---|---|---|---|---|---|
| LeadHive handyman (campaign 120252059969580026) | 120252060327500026 | $10/day (campaign) | 120252060329940026 | leadhivenz.com/handymen…video-v2 | **Enabled** |
| LeadHive sparky (campaign 120252059970060026) | 120252060328330026 | $10/day (campaign) | 120252060330040026 | leadhivenz.com/sparkies…video-edited | **Enabled** |
| HostFix owners + PMs (campaign 120252060087470026) | 120252060328740026 | $20/day | founding 120252060330100026, nationwide 120252060330250026, changeover 120252060330630026, price list 120252060330710026, PMs 120252060330770026, animated 120252060331490026 | hostfix.co.nz/?utm… | **Enabled** |
| HostFix tradies (campaign 120252059974030026) | 120252060329240026 | $20/day | 120252060332050026 | hostfix.co.nz/tradies?utm… | **Enabled** |

HostFix Instant Form ad sets 120252060270760026 and 120252060271090026 are **paused** (kept for
comparison; turn back on only if the landing pages underperform). The old ad sets on pixel
2212898842912576 (120252059971160026, 120252059972470026) showed "With issues" (unassociated pixel, $0
ever spent) and were **deleted 1 Dec 2026**; the same videos run in the landing-page ad sets.

**Decision (30 Nov 2026): one ad account for everything.** Joe wants all ads (LeadHive, HostFix,
The Tipsy Tui) in **Joe Ingram 980467938118272**, with Windsor connected to that account only.
The HostFix campaigns briefly built in the separate HostFix ad account (4122299028062440) were
deleted; its uploaded videos stay in that account's library unused. HostFix ads go into the two
HostFix campaigns above. Video IDs and thumbnail hashes in `hostfix-ads.json` belong to the HostFix
account, so the five videos not yet in 980467938118272 (nationwide, Ad 1, Ad 2, Ad 5, animated) must
be uploaded again there. The copy in `hostfix-ads.json` is unchanged. Windsor still needs the HostFix
**Page** granted, or every HostFix ad fails with "Facebook Page is Missing".

HostFix page: **61596524465533** (facebook.com/profile.php?id=61596524465533). Meta returns "Facebook
Page is Missing" until the page is added to the business, connected to ad account 980467938118272,
and ticked when Windsor is reconnected.

Owners + PMs ad set: custom 25 km radius around Queenstown and Wānaka, location types home / recent /
frequently in (catches absentee holiday-home owners), age 30–65, Advantage+ audience off, pixel `LEAD`
("HostFix owner lead" fires on the hostfix.co.nz form). Two ads to add:
1. **Owners | Founding partners video**: video `1337158968505942` (Drive "HostFix - edited"),
   thumbnail `9522b7446953022da50aa79443e67048`, headline "Free to join. Fixed prices. Pay when it's
   fixed.", CTA Learn more, link `https://hostfix.co.nz/?utm_source=facebook&utm_medium=paid&utm_campaign=qt-wanaka-owners&utm_content=founding-video`.
   Copy = the original founding-partners text, with "first 25 Queenstown properties / not in
   Queenstown?" replaced by "We're launching in Queenstown and Wānaka, with 100+ holiday homes already
   on the launch list."
2. **Property managers video**: video `1285228010673174` (Drive "HostFix video 3 - property managers"),
   thumbnail `d8fcf34fcfee7e7bfd0e755e1597419c`, headline "Never ring round for a tradie again", CTA
   Learn more, link `...&utm_campaign=qt-wanaka-owners&utm_content=pm-video`.

HostFix tradies (Ad 4): video `1885450432901560`, thumbnail `c9f323874a791239324f77599b536013`.

Videos uploaded to the new account from Google Drive (files are link-shared):
- Handymen - edited (Drive `1-o_8LMH-6VZ8WrcYwHUWg9q7StH-4cEs`) → video `1698273195236361`, thumbnail hash `d508cf34216945095e43f2c86893c0ea`
- Sparkies - edited (Drive `1pUE0hi7dlm38zfyZYsj7PnQCFXIFGogo`) → video `1161605213474161`, thumbnail hash `e8af9adaaa1a6c9a9c987160e6d48f43`.
  The raw cut (video `1128216699842193`) was uploaded first as a stand-in; its ad was deleted once the
  edited cut arrived.
- HostFix video 4 - tradies (Drive `1Zauv1Q6iFBA3XFsETajdaXEQsSrtKsfp`) → video `1885450432901560`, thumbnail hash `c9f323874a791239324f77599b536013`

Pixel note: the old pixel `2212898842912576` later showed as "Unassociated" on this account; ads now
optimise on Joe's new pixel `1592643136002904` (see "Back on the landing pages"). The Tipsy Tui was
rebuilt as Click-to-Messenger (see "Live 30 Nov 2026").

Do not rebuild: Traffic-objective campaigns, Workshop Recording, Content Hive (Melbourne), Tradie
Website AU, HostFix Waitlist Ad 5, sparky raw cut, workshop stills and retargeting.

## Audit 3 Dec 2026 (30 Nov – 3 Dec, account 980467938118272)

Spend $252 in 4 days (run rate $70/day). Meta's numbers checked against the area-check emails and
the HostFix database (`leads`, `tradie_leads`, `tradie_signups` in Lovable project a885afbb…).

| Ad set | Spend | Meta leads | Real | Verdict |
|---|---|---|---|---|
| LeadHive handyman, landing page | $39.12 | 8 | 8 area checks (1 junk), $4.89 each | Winner (LP converts 22%) |
| LeadHive sparky, landing page | $38.70 | 1 | 1 ("Somewhere else") | Losing: link CTR 1.3% vs 2.5%, LP converts 7% |
| HostFix tradies, landing page | $64.86 | 9 | 15 hand-ups (10 tagged `ad4-tradies`), 9 agreements signed | Winner; supply now ahead of owners |
| HostFix owners, landing page (7 ads) | $72.61 | 5 | 2 owner enquiries, **neither tagged to an ad** | Problem |
| The Tipsy Tui, Messenger | $32.05 | 2 chats | not checked (inbox not connected) | Watch ($16/chat vs $9.20 before) |

Tracking flaw: every HostFix form fires the same pixel event `Lead` (owner form in
`HostFixLanding.tsx`, tradie forms in `HostFixTradies.tsx` and `HostFixTradieJoin.tsx`), so Meta credits
tradie sign-ups to the owner ads and the owner ad set optimises toward tradies. Fix: owner form keeps
`Lead`, tradie forms fire a different event, tradie ad set re-pointed to it.

Clash: the handyman ad set targets the West Coast region while Ian Sands' West Coast campaign
(24590703010) waits on his confirmation; Property Care Ltd checked West Coast on 3 Dec.

The "Sign-up is open" owner ad links to app.hostfix.co.nz/sign-up, which is not in Lovable; owner sign-ups
there were not checked.

**3 Dec 2026:** HostFix Owners + PMs campaign 120252060087470026 **paused** on Joe's instruction (not
deleted; `enable_campaign` brings it back). Fix the shared `Lead` event before it runs again.

**5 Dec 2026:** LeadHive Handyman (120252059969580026) and Sparky (120252059970060026) campaigns
**paused** on Joe's instruction. Both Instant Form versions were already paused. Running now: HostFix
Tradies and The Tipsy Tui only.

**HostFix owners turned back on (found 5 Dec).** After the 3 Dec pause, campaign 120252060087470026 was
re-enabled outside this session with a trimmed lineup: Price list, How it works (animated), Sign-up is open,
and a new "Ad 5 Still ringing round (Joey voice)" linking straight to sign-up. Founding video, nationwide,
changeover and PMs ads are paused. It spent $21.65 on 4 Dec. Left running; the shared `Lead` pixel
event across all HostFix forms is still not fixed.

## Audit 8 Dec 2026 (30 Nov – 8 Dec, account 980467938118272)

Spend $480.90 in 9 days. Meta's lead counts checked against the area-check emails (utm tags) and the
HostFix database.

| Campaign | Spend | Meta leads | Real | Verdict |
|---|---|---|---|---|
| LeadHive Handyman, landing page | $53.04 | 10 | 9 area checks (1 wrong-service), $5.89 each; all 9 tagged `video-v2` | Winner. Link CTR 2.2%, frequency 1.8 |
| LeadHive Sparky, landing page | $53.91 | 1 | 1 ("Somewhere else") | Loser. Link CTR 1.1%, CPM $31.75 vs $21.06, 17 page views for 1 lead |
| HostFix Tradies, landing page | $135.89 | 12 | 12 tagged hand-ups, all 30 Nov – 3 Dec; 0 after, on $68.65 | Saturated; found paused |
| HostFix Owners + PMs | $173.74 | 8 | 5 owner enquiries, only 2 tagged to an ad (both 7 Dec, `ad2-price-list`) | Weak, $35 to $87 per real enquiry; still ACTIVE at $20/day |
| The Tipsy Tui, Messenger | $60.16 | n/a | Chats not visible in Windsor | Found paused; last spend 6 Dec |

Handyman fatigue watch: 0 leads on 4 Dec, one day only. Refresh creative due about 14 to 21 Dec.
Sparky: low click-through and low conversion, so an open-regions problem as well as a creative one
(open sparky regions are small: Northland, Hawke's Bay, Gisborne, New Plymouth, Nelson, Dunedin, Invercargill).
Shared `Lead` pixel event across HostFix forms still not fixed (Meta shows 8 owner leads, DB shows 5).
West Coast is still in the handyman targeting while Ian Sands' spot is unresolved (Kris 2 Dec, Jim 5 Dec).

**8 Dec 2026:** LeadHive Handyman (120252059969580026) and Sparky (120252059970060026) campaigns
**enabled** on Joe's instruction, budgets unchanged ($10/day each). Handyman and Sparky had been paused since 5 Dec.

**8 Dec 2026, geo-targeting changed on Joe's instruction** (replaces the old city/region lists; age 25 to 65 and Advantage audience unchanged):
- Handyman ad set 120252060327500026: Hawke's Bay region (2728); Hamilton, Tauranga, Wellington and Palmerston North (added later on 8 Dec) cities at 25 mile; South Auckland only as Manukau and Papakura at 10 mile. Dropped: Dunedin, Invercargill, Nelson, New Plymouth, Gisborne, Marlborough, West Coast (so the West Coast clash with Ian Sands is gone from Meta).
- Sparky ad set 120252060328330026: Auckland city at 20 mile with Manukau and Papakura excluded (South Auckland electrician spot is Dylan, Next Gen Electrical); Hawke's Bay region (2728); Dunedin at 25 mile. Dropped: Invercargill, Nelson, New Plymouth, Gisborne, Northland.
- Meta no longer accepts a radius on excluded cities, so the South Auckland exclusion covers the Manukau and Papakura city areas only. Outer South Auckland suburbs may still get some Sparky delivery.
- Open Areas page on leadhivenz.com should match these lists, and Hawke's Bay, Hamilton, Tauranga, Wellington handyman and Dunedin sparky were previously marked sold.

**8 Dec 2026:** LeadHive Handyman campaign (120252059969580026) daily budget raised **$10 to $30/day** on Joe's instruction (budget is set at campaign level, so set_adset_budget is rejected). Sparky unchanged at $10/day. Palmerston North added to Handyman targeting the same day.

## Audit 9 Dec 2026 (30 Nov – 9 Dec, account 980467938118272, NZD)

| Campaign | Spend | Meta leads | Real (area-check emails / DB) | Verdict |
|---|---|---|---|---|
| LeadHive Handyman (open regions) | $75.97 | 22 | 22 area-check emails (excl. Joe's test), $3.45 per lead | Working. 9 Dec alone: $22.93, 12 leads, CTR 5.2%, CPC $0.41 after new areas + $30/day |
| LeadHive Sparky (open regions) | $67.72 | 2 | 3 electrician area checks (Deo 1 Dec, PSL 3 Dec, Ampup 9 Dec) | Weak overall ($33.86 per lead). 9 Dec after new areas: CTR 4.0%, CPC $0.86 vs 2.2% / $1.47 before |
| HostFix Owners + PMs | $196.90 | 9 | 5 owner enquiries in DB, 2 tagged to Meta (both 7 Dec, ad2-price-list) | Leak: $39 to $98 per real enquiry, no approved tradies or plumber to serve them. Still ACTIVE $20/day |
| HostFix Tradies | $135.89 | 12 | 12 tagged hand-ups, all 30 Nov to 3 Dec | Paused, saturated |
| The Tipsy Tui Messenger | $60.16 | n/a | n/a | Paused |
| LeadHive Claude Workshop Live 16 Dec (AU) | $61.17 (9 Dec only) | 1 | n/a | New. $150/day budget, CPM $89.82, 18 clicks, $61 per lead so far |
| LeadHive AU Roofer Partners (Instant Form) | $16.99 (9 Dec only) | 0 | n/a | New. $40/day, too early |
| Old Instant Form Handyman and Sparky | $4.16 | 1 | n/a | Paused |

Total $618.96, of which HostFix $332.79 (54%). Active daily budgets: Handyman $30, Sparky $10, HostFix Owners $20, Workshop $150, Roofers $40 (about $250/day if all run at cap).
Handyman Meta leads reconcile with area-check emails almost 1:1, so LeadHive tracking is sound. Frequency is 1.1 to 1.4 everywhere, so no fatigue yet.
Area-check spike: 13 handyman area checks on 9 Dec (NZ) and 3 more on 10 Dec, 9 of the 22 saying Auckland although only South Auckland is open; a "South Auckland Handyman & Builder" lead page exists (lead 29 Nov), so confirm that spot is free before selling it.
Shared `Lead` pixel event across HostFix forms still not fixed (Meta shows 9 owner leads, DB shows 5).

## Audit 11 Dec 2026 (30 Nov – 10 Dec, plus 11 Dec so far, account 980467938118272, NZD)

Spend 30 Nov to 10 Dec: **$869.69** (10 Dec alone $250.59, 65% of it Workshop). 11 Dec so far: $209.21. Google Ads is not connected to Windsor, so this is Meta only.

| Campaign | Spend | Meta leads | Real | Verdict |
|---|---|---|---|---|
| LeadHive Handyman | $108.78 | 28 ($3.89 each) | 26 area-check emails 9 to 11 Dec vs 24 Meta leads same days | Cheap and tracked properly, but only 8 of 26 (31%) are in an open region; 16 say "Auckland" |
| LeadHive Sparky | $84.97 | 4 | 5 electrician area checks 9 to 11 Dec (3 Auckland, 1 Waikato, 1 somewhere else) | 9 to 10 Dec $10.35 per lead vs $53.91 before the 8 Dec geo change |
| HostFix Owners + PMs | $214.04 | 11 | About 5 real owner enquiries in the DB, 0 since 9 Dec | Leak, about $43 per real enquiry; still ACTIVE at $20/day |
| HostFix Tradies | $135.50 | 12 | 12 sign-ups in the DB | $11.29 each, all 30 Nov to 3 Dec, then $68.65 for 0; paused |
| Claude Workshop Live 16 Dec (AU) | $225.14 | n/a | 6 purchases, $364.49 value (1 on 9 Dec, 5 on 10 Dec) | ROAS 1.62, $37.52 per ticket, CPM $95 to $97; profitable |
| LeadHive AU Roofer Partners | $36.52 | 0 | 0 from 23 clicks | CPM $27.69 then $53.92; form needs a test lead |
| The Tipsy Tui Messenger | $60.16 | n/a | n/a | Paused since 6 Dec |

**Correction:** the 9 Dec audit logged the Workshop budget as $150/day. Meta reports the ad set at **$200/day** (20000 minor units), and it spent $163.97 on 10 Dec and $131.45 by mid-afternoon 11 Dec.

Handyman area checks by region, 9 to 11 Dec: Auckland 16, Wellington 4, Hawke's Bay 2, South Auckland 1, Tauranga 1, Northland 1 (not targeted), Somewhere else 1; Hamilton 0, Palmerston North 0. One ad set means Meta sends most delivery to Auckland, the biggest and cheapest audience. Auckland handyman is already sold, so about $9.60 per open-region area check, not $3.
Active daily caps: Handyman $30, Sparky $10, HostFix Owners $20, Workshop $200, Roofers $40 = $300/day.

**11 Dec 2026, paused on Joe's instruction:** HostFix Owners + Property Managers campaign (120252060087470026) and LeadHive AU Roofer Partners campaign (120252209146800026). Both reversible with `enable_campaign`. Running now: Handyman ($30/day), Sparky ($10/day), Workshop ($200/day).

## Price-first handyman ad built 14 Dec 2026 (all PAUSED)

Joe's price-first test: the "$5,000, 3 months, qualified inquiries" to-camera video (`handy-ad.mp4`, 35 s, 1080x1920) sold as a **one-off $5,000 for 90 qualified enquiries over 3 months**, not a monthly plan. The offer is the one made to Tom's Glass and Glazing: 30 enquiries a month, and the client does not pay for any enquiries missed.

| Piece | ID / value |
|---|---|
| Campaign | `120252276350260026` "LeadHive Handyman \| Price-first $5k offer \| NZ-wide", OUTCOME_LEADS, **$20/day campaign budget (placeholder, Joe has not set one)**, PAUSED |
| Ad set | `120252276354330026`, NZ country-wide, ages 25 to 65, OFFSITE_CONVERSIONS on pixel 1592643136002904 event LEAD, PAUSED. **Tradie filter added 14 Dec, Advantage+ audience off** (see "Audience filter" below) |
| Ad | `120252276360580026` "Handymen - Price-first $5k video \| Sign-up page", page 1232945516571020, LEARN_MORE, PAUSED |
| Video | Meta video `1891990955134374`, re-encoded to H.264 (12 MB), hosted on the leadhivenz.com asset CDN `/__l5e/assets-v1/07eb229c-d247-4abf-9f4c-954d1be9d4b4/handy-ad.mp4` (public path `/ads/handy-ad.mp4` after publish) |
| Thumbnail | `/__l5e/assets-v1/42d0d0e2-3f21-4cc4-941c-96a7ba9b9246/handy-ad-thumb.jpg` |
| Link | `https://leadhivenz.com/handyman-offer?utm_source=facebook&utm_medium=paid&utm_campaign=handyman-price-first&utm_content=handy-ad-video` |

Copy: headline "$5,000 for 90 guaranteed enquiries", description "One handyman per region". Primary text leads with "$5,000 for 90 qualified enquiries. Guaranteed." and "You don't pay for any enquiries I miss."

Landing pages (Lovable project ec2c7f2f, standalone noindex routes, none in the sitemap):
- `/handyman-offer`: full sign-up form, **no Loom video** (the Loom sells monthly plans). Collects business, name, mobile, email, trade, region, suburbs covered, main jobs, years in business, team size, average job value, monthly capacity, where work comes from, website, start date, best call time, NZBN and a free-text note. Extra answers are saved in `area_check_enquiries.details` (jsonb) and emailed to hello@ as "Offer sign-up". No automatic welcome email or starter deck is sent, because the deck describes monthly plans.
- `/tradesman-offer`: all-trades version for a future all-trades ad. Keeps the How It Works Loom and the standard area-check email, with the trade select starting empty.

**Published 14 Dec 2026** (Lovable commit da7b9ba): both pages checked live, `/handymen` and `/sparkies` unchanged, `/ads/handy-ad.mp4` serves. The migration (`0014_area_check_details`) and the `offer-signup` email branch share one backend with the live site, so they went live as soon as Lovable ran them. No end-to-end test enquiry has been submitted (email path covered by unit tests only).

Both fire pixel `ViewContent` and `Lead` only after the row is saved (content names "Handyman price-first offer" and "Tradesman offer").

Notes:
- NZ-wide targeting will deliver to regions that are already taken (Auckland handyman is sold, South Auckland is Tom's). The region field is the filter; sort sign-ups by region before ringing.
- The guarantee wording is public on the page and in the ad. Refund exposure is about $64 incl. GST per enquiry short of 90, so only enable it if Joe is comfortable with that.
- The video was not transcribed (no speech-to-text available here); copy was matched to the on-screen captions. Joe should confirm the video says 90 enquiries.

### Audience filter on the two new NZ-wide ad sets (14 Dec 2026)

Both ad sets were first built broad (NZ, 25 to 65, Advantage+ audience), which would show a $5,000 tradie offer to the general public. Joe asked for a filter, so both ad sets now use `flexible_spec` (any one match qualifies) with Advantage+ audience **off** so it is a hard filter:
- Behaviours: Small business owners `6002714898572`, Business page admins `6020530281783`
- Employers: SELF EMPLOYED CONTRACTOR `461914397236920`, self employed builder `114842485193327`, Self Employed Entreprenur `119820421372934`
- Job titles: Plumber `108176195869636`, Master Plumber `438008263017831`, Electrician `103765306328239`, Master electrician `103779272993442`

Not yet checked: the resulting NZ audience size, and delivery. A hard filter in a small market can raise cost per lead, so watch the first two days and loosen it (for example by turning Advantage+ audience back on with these as suggestions) if it starves. The live Handyman LP ad set is unchanged.

## All-trades ad built 14 Dec 2026 (PAUSED, video NOT yet attached)

Joe's all-trades video (`alltrades-ad.mp4`, 45 s, 1080x1920, no price in the video, sells the monthly model): "one plumber, sparky, roofer per region", points to a landing page, call tracking and Google Ads demo.

| Piece | ID / value |
|---|---|
| Campaign | `120252276761350026` "LeadHive All Trades \| Tradesman offer \| NZ-wide", OUTCOME_LEADS, **$20/day placeholder**, PAUSED |
| Ad set | `120252276761570026`, same NZ-wide setup and tradie filter as the handyman ad set, PAUSED |
| Ad | **Not created yet.** Blocked on the video upload (below) |
| Video files on the asset CDN (all byte-identical to the local files) | 1080x1920 16.3 MB `/__l5e/assets-v1/d46be360-6750-41a4-9933-009c189a5947/alltrades-ad.mp4`; 1080x1920 8.3 MB `/__l5e/assets-v1/9c7a2aad-274d-4a67-850e-fdfd686f55e7/alltrades-ad-small.mp4`; 720x1280 5.0 MB `/__l5e/assets-v1/aece731f-8818-4ef2-8df0-f413c8e3fd8d/alltrades-ad-720.mp4` (not wanted, Joe asked for 1080) |
| Thumbnail | `/__l5e/assets-v1/81cc6930-7f7b-4b6b-88ca-719c5adf475b/alltrades-ad-thumb.jpg` |
| Link | `https://leadhivenz.com/tradesman-offer?utm_source=facebook&utm_medium=paid&utm_campaign=alltrades&utm_content=alltrades-ad-video` |

Planned copy: headline "One tradie per region gets the leads", description "Is your region still open?", CTA LEARN_MORE, page 1232945516571020. Primary text: "Tradies: just started a business, or gone quiet after winter? ... I only work with one plumber, one sparky, one roofer per region. Is your region still open? Tap below, watch how it works and fill in the form."

**Video upload problem:** Windsor `create_ad_video` timed out ("graph.facebook.com read timed out, 45 s") on every attempt on 14 Dec, about 9 in all, with the 16 MB, 8 MB and 5 MB files. Re-uploading the handyman video that worked at 03:37 also timed out, so it is Meta/Windsor video processing being slow, not the file or the CDN (a CDN download takes about 1 s). Quick Meta calls (targeting, audiences) work normally. The timed-out uploads may have created unused videos in the ad account library. Retry later; do not spam it, as each attempt may queue another Meta transcode.

Open before enabling either campaign: Joe's go, a real daily budget for each, and the filter check above.

### 14 Dec 2026, handyman go-live (Joe approved: "enable")

- **End-to-end test passed** on the live `/handyman-offer` page (headless browser, Meta pixel blocked so it did not count as a Lead): the form saved a row with every field, including the `details` answers; the `offer-signup` email to hello@leadhivenz.com was sent and shows delivered in Resend; no welcome email or starter deck went to the test address. The test row was deleted by its exact id afterwards.
- **Enabled:** campaign `120252276350260026` (ACTIVE, $20/day) and ad `120252276360580026` (ACTIVE).
- **Ad set `120252276354330026` is still PAUSED.** `enable_adset` failed four times with a transient Meta "code 2, unexpected error", so nothing is delivering yet. A follow-up retry is scheduled. Enable it in Ads Manager if the retry fails.
- Joe confirmed the handyman video says 90 enquiries.
- The all-trades campaign, ad set and ad are still PAUSED and have not been approved to enable.

**Update 14 Dec 2026, about 06:40 UTC:** handyman ad set `120252276354330026` is now **ENABLED** (Windsor `enable_adset` succeeded on the retry, Joe approved). Handyman campaign, ad set and ad are all ACTIVE at $20/day. The all-trades campaign, ad set and ad remain PAUSED and unapproved.

**Update 14 Dec 2026, about 06:55 UTC, all-trades ad built (PAUSED, not approved to enable):** the scheduled retry of `create_ad_video` worked with the 1080x1920 16 MB file (asset `d46be360…`): Meta video id `997419859761008`. Ad `120252277152030026` "All trades | Joe video 1080 (14 Dec)" was created in ad set `120252276761570026` with the planned copy: headline "One tradie per region gets the leads", description "Is your region still open?", CTA LEARN_MORE, link `https://leadhivenz.com/tradesman-offer?utm_source=facebook&utm_medium=paid&utm_campaign=alltrades&utm_content=alltrades-ad-video`, thumbnail `alltrades-ad-thumb.jpg`. Primary text: "Tradies: just started a business, or gone quiet after winter? I run Google Ads that put ONE tradie per trade, per region, at the top of Google the moment someone in your area needs a job done. They tap. Your phone rings. Every call tracked and recorded, no shared leads. I only work with one plumber, one sparky, one roofer per region. Is your region still open? Tap below, watch how it works and fill in the form." Windsor creates ads paused by default (status not independently confirmed because `get_data` is failing). Campaign `120252276761350026` and ad set `120252276761570026` are PAUSED. Still needs Joe's go and a real daily budget before enabling.

## Audit 15 Dec 2026 (Meta only, account 980467938118272, NZD, data to about 13:25 NZ on 15 Dec)

Google Ads is **not** connected to Windsor on this login ("No google_ads accounts are configured"), so nothing below covers Google. Max's 14 Dec email in hello@ says Google Ads is connected and reports week spend $1,729, 44 conversions, $39 blended cost per lead; that could not be reproduced from here, so treat it as unverified.

Meta spend, last 30 days: **$1,892.43** (Workshop 57%, trade-partner recruitment 21%, HostFix 19%, Tipsy Tui 3%).

| Campaign | Status | Spend | Meta leads | Cost per lead | Note |
|---|---|---|---|---|---|
| Claude Workshop Live 16 Dec (AU) | ACTIVE, $200/day | $1,074.69 | 19 purchases | $56.56 per ticket | See below |
| Handyman open regions (landing page) | PAUSED, no spend since 13 Dec | $177.94 | 44 | $4.04 | Best engine; only about 31% of leads were in open regions (11 Dec check) |
| Sparky open regions (landing page) | PAUSED, no spend since 13 Dec | $127.01 | 6 | $21.17 | Weak |
| Handyman price-first $5k, NZ-wide | ACTIVE, $20/day | $20.66 | 0 | n/a | 820 impressions, 5 link clicks, too early |
| HostFix Owners + PMs | PAUSED (11 Dec) | $226.81 | 11 | $20.62 | About 5 real owner enquiries |
| HostFix Tradies | shows ACTIVE, $0.39 spend since 11 Dec | $135.89 | 14 | $9.71 | 12 real sign-ups |
| AU Roofer Partners (instant form) | PAUSED (11 Dec) | $65.11 | 0 | n/a | Form needed a test lead |
| Old instant-form handyman and sparky | PAUSED | $4.16 | 1 | n/a | |
| The Tipsy Tui Messenger | PAUSED | $60.16 | n/a | n/a | |
| All-trades | PAUSED, never enabled | $0 | n/a | n/a | Not approved |

### Workshop (9 to 15 Dec, 15 Dec partial)

Meta: $1,074.69 spend, 12,677 impressions (CPM $84.77), 229 link clicks, 215 landing page views, 19 purchases worth $1,152.88 (ROAS 1.07). Stripe shows 20 paid A$50 tickets (none refunded), so one ticket is not attributed to the ad: $53.73 per ticket if all 20 count.

| Date | Spend | Tickets | Per ticket |
|---|---|---|---|
| 9 Dec | $61.17 | 1 | $61.17 |
| 10 Dec | $163.97 | 5 | $32.79 |
| 11 Dec | $213.35 | 3 | $71.12 |
| 12 Dec | $176.99 | 3 | $59.00 |
| 13 Dec | $215.65 | 6 | $35.94 |
| 14 Dec | $158.17 | 1 | $158.17 |
| 15 Dec (partial) | $85.39 | 0 | n/a |

Cost per ticket was $37.52 at the 11 Dec audit and is $56.56 now. Last 3 days: $459.21 for 7 tickets = $65.60, above the NZ$60.75 a ticket is worth. Last 2 days: $243.56 for 1 ticket. Page converts at about 8.8% of landing page views. Meta "Lead" events (5, $214.94 each) are not a meaningful measure here; the funnel is paid tickets. Free RSVPs are not visible in Meta or Gmail (only a test RSVP).

Recommendation: the marginal ticket now costs more than it earns. Cut the cap or pause on the last day, Joe's call. Not changed.

### Other findings

- Handyman and Sparky open-regions campaigns stopped spending after 13 Dec (PAUSED). Handyman was $3.74 to $5.72 per lead at 33 to 57 link clicks a day. Price-first is getting 2 to 3 link clicks a day ($4.13 per link click vs about $0.45). Early, and the price filter is meant to screen, but the hard audience filter may be starving it. Checkpoint at about 2,500 impressions or $60 spend; if there are still no sign-ups by 17 or 18 Dec, loosen the filter.
- Do not enable all-trades until price-first has numbers.
- HostFix Tradies campaign shows ACTIVE but has spent only $0.39 since 11 Dec; confirm the ad set is off.
- Roofer AU: do not re-enable until the instant form has had a test lead.

**15 Dec 2026, workshop campaign paused on Joe's instruction** (`pause_campaign` on `120252189078490026`, Windsor confirmed "paused successfully"). Reversible with `enable_campaign`. Spend at pause about $85 for the day. Stripe net per A$50 ticket on the one charge checked: NZ$57.02 (NZ$60.65 gross, NZ$3.63 fees incl. currency conversion), so 20 tickets is about NZ$1,140 net against $1,074.69 ad spend, roughly +NZ$65 before any other workshop costs (+NZ$9 if only the 19 Meta-attributed tickets are counted).

### Workshop "tomorrow" ad, built 15 Dec 2026 (PAUSED, not approved to enable)

What the data says works: the only creative that has ever sold tickets is Joe to camera with the "$1,000 vs $50" price anchor in the first 3 seconds (old account: 42 tickets, $2,400 on $1,757; this round 19 Meta tickets on $1,074.69). Recording, stills and retargeting ads all lost in the old account. The live video (26 s, 1080x1920) opens "$1,000" then "$1,000 crossed out, $50", then shows "Live on Zoom 5pm 16 December", Projects/Skills/Connectors, a "GUARANTEED +10% more jobs won" badge, and ends on "16 DEC 5PM LIVE ON ZOOM $50". The page converts at about 8.8% of landing page views overall but only 1 sale from 55 views on 14 and 15 Dec, so the cost problem is the cold audience (CPM $85), not the page.

New ad `120252291113100026` "Joe to camera | TOMORROW | $1,000 vs $50 | Workshop page (15 Dec)" in ad set `120252189082490026` (same video id `2319360858607779`, BOOK_NOW). Headline "Tomorrow 5pm: Claude AI workshop, $50". Primary text opens "Tomorrow, 5pm Sydney time. Live on Zoom." then the $1,000 vs $50 line, the time list, "set you up with your AI brain, so it's running your quotes, follow-ups and admin when you're back in January" and "30-day money-back guarantee. Grab your seat tonight." Link has `utm_content=tomorrow-ad`. Page claims checked against https://leadhivenz.com/workshop (30-day guarantee, two hours, 5pm AEDT, countdown is live).

The ad set ends automatically at 3pm AEDT Wed 16 Dec (`end_time` 2026-12-16T15:00:00+1100) and its budget is $200/day. The workshop campaign `120252189078490026` is PAUSED, so nothing here spends until the campaign is re-enabled; the old ad inside the ad set is still ACTIVE and would run alongside the new one unless paused.

## Audit 15 Dec 2026, evening (Meta only; Windsor serves cached data, so recent hours may lag)

Google Ads is still not connected to Windsor on this login. The Stripe connection in this session now lists only the HostFix account, so workshop tickets could not be re-checked against LeadHive's Stripe; Meta shows 0 workshop purchases on 15 Dec.

**What changed after the 00:30 UTC workshop pause (all through Windsor, client "Claude-User", not this session):**
- 04:07 UTC ad set `AU | Broad 25-65 | Purchase | Promo video 15 Dec` created in the workshop campaign: **$150 lifetime budget**, ends 5pm NZ Wed 16 Dec (3pm Sydney), Advantage+ audience on.
- 04:10 UTC original workshop ad set `120252189082490026` paused (it holds the old ad and the paused "TOMORROW" ad `120252291113100026`, so neither runs).
- 04:26 UTC new ad "Joe to camera | Last chance | captions | Workshop page" created active (video 1171185185773483, headline "Last chance: Claude AI workshop for tradies, $50"), its ad set enabled, then workshop campaign `120252189078490026` **re-enabled**. First delivery: $5.77, 55 impressions, CPM $104.91. Too early to judge; spend is capped at $150.
- HostFix Tradies `120252059974030026` re-enabled at 00:22 UTC (Ad 4: $9.14 on 15 Dec, 7 link clicks, 0 leads). HostFix Owners + PMs `120252060087470026` re-enabled at 04:10 UTC with new "Ad 7 Owner v2 Joey to camera (15 Dec)" ($0.70 so far).

**Handyman price-first $5k (ACTIVE, $20/day):** $23.11 over 14 and 15 Dec, 932 impressions, 7 link clicks, 5 landing page views, 0 leads, CPM $24.80. It is spending about $12 a day against a $20 cap, so the hard tradie filter is limiting delivery. No new area-check or offer sign-up rows in the database since 13 Dec 02:57 UTC.

**Old Handyman and Sparky open-regions campaigns:** PAUSED, last spend 13 Dec, but Windsor's history shows no pause after they were enabled on 8 Dec, so they were paused in Ads Manager or by Meta. Handyman was $3.74 to $5.72 per lead.

**Workshop to date (unchanged):** $1,074.69 on 9 to 15 Dec before the re-launch, 19 Meta purchases ($56.56 each), about NZ$57 net per ticket after Stripe fees.

**All-trades ad enabled on Joe's go-ahead ("make it live", twice).** Enabled through Windsor after the confirmation step (campaign, then ad set, then ad), at the $20/day placeholder budget:
- Campaign `120252276761350026` "LeadHive All Trades | Tradesman offer | NZ-wide": ACTIVE, `daily_budget` 2000 (cents).
- Ad set `120252276761570026` "NZ-wide | 25-65 | Lead on landing page": ACTIVE. Advantage+ audience off; flexible_spec layers behaviours, 3 work employers and 4 work positions; NZ home and recent.
- Ad `120252277152030026` "All trades | Joe video 1080 (14 Dec)": ACTIVE. Video 997419859761008, LEARN_MORE, link `/tradesman-offer` with `utm_campaign=alltrades`, headline "One tradie per region gets the leads".
- Reversible with `pause_campaign` on `120252276761350026`.
- The earlier note "do not enable all-trades until price-first has numbers" is overridden by this go-ahead. Price-first handyman still has 0 leads on about $23, and its audience is starving, so check both at the same time: if all-trades follows the same pattern (spend well under $20/day), the audience filter is the cause.
- The first earlier confirmation tokens expired when the worker restarted, so this was enabled in a later session. The Meta ad itself still needs Meta's review, so delivery may lag by a few hours.
