# Client lead list (PDF)

One PDF per client: every lead (calls and web forms), what they wanted, what happened, and a rough job value.
First built 18 Dec 2026.

Code only. Never commit the Nimbata CSV, annotation files or PDFs (customer data).

## Rules
- Missed calls are leads. A call that went unanswered, or reached voicemail with no message left, is listed as
  "Missed call" with a nominal $110–$250 ex GST.
- One lead per person. Anyone who rang more than once is tagged "Called twice / 3 times" with answered vs missed.
- Calls that connected but captured nothing about the job ("Connected, no detail captured") also count as leads,
  with the same nominal value.
- Not counted as leads: wrong numbers, spam or overseas auto-dialer calls (0-second unanswered calls from +61 mobiles) and enquiries for another trade. Marked `notjob`, which also keeps them out of the call-back list and the totals.
- Values are rough estimates ex GST, built from the rates the client quoted on the calls, not quotes.
- Nimbata times are UTC. NZ clients: `Pacific/Auckland` (default). AU clients: pass `--tz Australia/Sydney --tz-label "Sydney time"`.

## Inputs per client
1. Nimbata "Completed Calls" CSV for that client's tracking name (Joe exports it).
2. Web-form leads from hello@leadhivenz.com (Resend emails titled with the campaign name), as a small JSON list:
   `[{"utc": "2026-01-01T00:00:00Z", "number": "021 000 0000", "name": "Example Name", "area": "Suburb", "note": "...", "low": 150, "high": 450}]`
   (`utc` is the Resend email time. A web lead whose number matches a caller is merged into that caller as "Web + call".)

## Steps
```bash
T=tools/lead-list
python3 -I $T/build_lead_list.py skeleton --csv calls.csv --web web.json --out annotations.json
#  review annotations.json: set status, tidy the note, add low/high, merge same-person numbers (list both in nums)
python3 -I $T/build_lead_list.py render --csv calls.csv --annotations annotations.json \
  --client "Client Name" --campaign "Tracking name" --logo logo.jpg --out leads.html \
  --rates "the rates <client> quoted on these calls and typical <town> prices for the job described"
node $T/topdf.js leads.html LeadHive_Client_All_Leads.pdf "Client Name"
```
`render` refuses to run while any caller is unannotated or still marked `REVIEW`.

Status keys: `arranged`, `won`, `message`, `web`, `quoted`, `lost`, `missed`, `nodetail`, `notjob`.

`skeleton` marks callers who were never answered as `missed`, answered calls with no Nimbata note as `nodetail`, and copies
Nimbata's own call notes into `note`.
Judgement calls (what the job is, whether it was a voicemail greeting, the value range) are reviewed by hand
before rendering. Check at least pages 1 and last in the PDF; aim for no orphan page.
