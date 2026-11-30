# HostFix landing page (for ads)

The page Facebook ads point to: lead form first, then the Loom video, the deal (free to join,
fixed prices, pay when it's fixed), prices and questions. Nothing is sold on the page: the next step
is a phone call. Built here, hosted on Lovable (project "HostFix Queenstown").

- `src/HostFixLanding.tsx`: the owner page. The Loom link is the one constant at the top.
- `src/HostFixTradies.tsx`: the tradie page at `/tradies`: the walkthrough video, how a job works, what jobs pay, the rules, and a "put my hand up" form. Its Loom link is the constant at the top.
- `lovable/tradies.tsx` and `lovable/api-public-tradie-leads.ts`: the Lovable route and the server route that saves a tradie lead to `tradie_leads` and emails it.
- `src/hostfix.css`: its styles.
- `lovable/index.tsx`: the Lovable page route; its form posts to `/api/public/leads`.
- `lovable/api-public-leads.ts`: saves each lead, then emails it to hello@leadhivenz.com through Resend (needs the `RESEND_API_KEY` secret in Lovable). Since 29 Nov 2026 it also sends the lead a welcome email from hello@hostfix.co.nz with the link to set up their account (app.hostfix.co.nz/sign-up); the "You're in." card carries the same link. From 30 Nov 2026 the owner form has no "Repairs today" or "Call you" boxes, and sending it leaves a 30-minute cookie (`hf_prefill`, `.hostfix.co.nz`: name, email, mobile) that fills in the sign-up form on app.hostfix.co.nz. On `/tradies`, "put my hand up" now leads straight on to `/tradies/join` ("Finish my sign-up", ad tags kept) with name, mobile and email filled in from `sessionStorage` (`hf_tradie_prefill`). The site also carries a second Meta pixel (1592643136002904) beside the first.
- `npm install && npm run build && npm run preview` shows it locally (leads kept in the browser only). Add `?page=tradies` for the tradie page.

Copied into Lovable as `src/components/HostFixLanding.tsx`, `src/hostfix.css` (imported from
`src/styles.css`) and `src/routes/index.tsx`.
