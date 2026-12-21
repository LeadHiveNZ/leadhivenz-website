import { createFileRoute } from "@tanstack/react-router";

/**
 * POST /api/public/leads
 * Saves a lead from the landing page form, then emails it to Joe.
 * The lead is saved first: if the email fails, the lead is still in the leads table.
 * Lovable path: src/routes/api/public/leads.ts
 */
const LEAD_EMAIL_TO = "hello@leadhivenz.com";
// Resend's shared sender: it can only deliver to the address that owns the Resend account.
// Once a domain is verified in Resend, change this to an address on that domain.
const LEAD_EMAIL_FROM = "HostFix Leads <onboarding@resend.dev>";
const WELCOME_EMAIL_FROM = "HostFix <hello@hostfix.co.nz>";

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed === "" ? null : trimmed;
}

function nzTime(date: Date): string {
  return new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium", timeStyle: "short" }).format(date);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export const Route = createFileRoute("/api/public/leads")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Require an exact same-origin browser submission; this is not bot authentication.
        const origin = request.headers.get("origin");
        if (!origin || origin !== new URL(request.url).origin) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }
        const fetchSite = request.headers.get("sec-fetch-site");
        if (fetchSite && fetchSite !== "same-origin") {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }
        if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
          return Response.json({ error: "Invalid content type" }, { status: 415 });
        }
        // Limit bytes while reading, rather than buffering an unlimited request first.
        const reader = request.body?.getReader();
        if (!reader) return Response.json({ error: "Invalid JSON" }, { status: 400 });
        const chunks: Uint8Array[] = [];
        let length = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            length += value.byteLength;
            if (length > 5000) {
              await reader.cancel();
              return Response.json({ error: "Too long" }, { status: 413 });
            }
            chunks.push(value);
          }
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        } finally {
          reader.releaseLock();
        }
        const bytes = new Uint8Array(length);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          return Response.json({ error: "Please check the form" }, { status: 400 });
        }
        const body = parsed as Record<string, unknown>;
        const name = text(body["name"], 100);
        const phone = text(body["phone"], 30);
        const email = text(body["email"], 255);
        const properties = typeof body["properties"] === "number" || typeof body["properties"] === "string" ? Number(body["properties"]) : NaN;
        if (
          name === null || name.length < 2 ||
          phone === null || phone.replace(/\D/g, "").length < 8 || !/^[0-9+()\s-]+$/.test(phone) ||
          email === null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          !Number.isInteger(properties) || properties < 1 || properties > 500
        ) return Response.json({ error: "Please check the form" }, { status: 400 });

        const role = text(body["role"], 20);
        const town = text(body["town"], 100);
        if (role === null || !["owner", "homeowner", "manager", "cohost"].includes(role) || town === null || town.length < 2) {
          return Response.json({ error: "Please check the form" }, { status: 400 });
        }
        const lead = {
          name, phone, email, properties, role, town,
          who_now: text(body["who_now"], 40),
          call_time: text(body["call_time"], 40),
          suburb: text(body["suburb"], 100),
          utm_source: text(body["utm_source"], 255),
          utm_campaign: text(body["utm_campaign"], 255),
          utm_content: text(body["utm_content"], 255),
          fbclid: text(body["fbclid"], 500),
        };

        let saved: { id: string; created_at: string };
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.from("leads").insert(lead).select("id, created_at").single();
          if (error || !data) {
            console.error("Lead could not be saved", error?.code);
            return Response.json({ error: "Could not save" }, { status: 500 });
          }
          saved = data;
        } catch {
          console.error("Lead could not be saved");
          return Response.json({ error: "Could not save" }, { status: 500 });
        }

        // Every failure after saving returns success, including missing secrets and timeouts.
        const key = process.env["RESEND_API_KEY"];
        if (!key) {
          console.error("RESEND_API_KEY is not set, so no lead email was sent");
          return Response.json({ ok: true, emailed: false });
        }
        let emailed = false;
        try {
          const source = [lead.utm_source, lead.utm_campaign, lead.utm_content].filter(Boolean).join(" / ") || "direct";
          const lines = [
            `New HostFix lead. Call within the hour.`,
            ``,
            `Name: ${lead.name}`,
            `Mobile: ${lead.phone}`,
            `Email: ${lead.email}`,
            `They are: ${{ owner: "a holiday-home owner", homeowner: "a homeowner (their own home, not a holiday let)", manager: "a property manager", cohost: "a co-host or cleaner" }[lead.role] ?? lead.role}`,
            `Properties: ${lead.properties}`,
            `Town: ${lead.town}`,
            `Repairs today: ${{ me: "them, ringing round", manager: "their property manager", handyman: "a handyman they know", nobody: "nobody, it piles up" }[lead.who_now ?? ""] ?? "not said"}`,
            `Call them: ${{ morning: "morning", afternoon: "afternoon", evening: "after 6pm", text: "text first" }[lead.call_time ?? ""] ?? "any time"}`,
            ``,
            `Came from: ${source}`,
            `When: ${nzTime(new Date(saved.created_at))} (NZ time)`,
            ``,
            `Ask them: what happened the last time something broke with a guest in the house?`,
          ];
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            signal: AbortSignal.timeout(10000),
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `hostfix-lead-${saved.id}` },
            body: JSON.stringify({
              from: LEAD_EMAIL_FROM,
              to: [LEAD_EMAIL_TO],
              reply_to: lead.email,
              subject: `New HostFix lead: ${lead.name}, ${lead.properties} ${lead.properties === 1 ? "property" : "properties"} (${lead.town})${lead.role === "manager" ? " MANAGER" : lead.role === "homeowner" ? " HOMEOWNER" : ""}`,
              text: lines.join("\n"),
            }),
          });
          if (!response.ok) {
            // Do not log provider bodies: they may contain credentials or submitted details.
            console.error(`Lead email failed [${response.status}]`);
          } else {
            emailed = true;
          }
        } catch {
          console.error("Lead email failed");
        }

        // The lead's own welcome email, with the link to set up their account. Never changes the answer.
        try {
          const firstName = lead.name.split(/\s+/)[0] ?? "";
          // HTML with a button, never a web address in the words: Outlook and Hotmail rewrite every address in an
          // email, and in plain text the reader sees the rewritten one (hostfix/AGENTS.md, the email rule).
          const p = (words: string) => `<p style="margin:0 0 16px">${words}</p>`;
          const welcomeHtml =
            `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>` +
            `<body style="margin:0;padding:0;background:#ffffff">` +
            `<div style="max-width:560px;margin:0;padding:24px 20px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:#24122a">` +
            `<p style="margin:0 0 22px;font-size:20px;font-weight:800;letter-spacing:-0.01em;color:#3b1e3f">HostFix</p>` +
            p(`Hi ${escapeHtml(firstName)},`) +
            p(`Thanks for your interest in HostFix: fixed-price repairs for holiday homes, done by a checked local tradie. Our target is a tradie on site within 24 hours.`) +
            p(`If your place is in Queenstown, Arrowtown or Wānaka, you can set up your account now. It takes about 2 minutes.`) +
            `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px"><tr>` +
            `<td align="center" bgcolor="#3b1e3f" style="border-radius:999px;background:#3b1e3f">` +
            `<a href="https://app.hostfix.co.nz/sign-up" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;font-weight:700;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:999px">Set up my account</a>` +
            `</td></tr></table>` +
            p(`Add your properties and you're ready the day bookings open. It's free, and no card is needed yet: we'll email you the day we go live, and you add one then. It's only charged when a job is done.`) +
            p(`Somewhere else in New Zealand? We're opening area by area, and we'll email you when yours opens.`) +
            p(`Any questions, just reply to this email.`) +
            `<p style="margin:0;padding-top:16px;border-top:1px solid #e2d9e6;font-size:14px;line-height:1.5;color:#6a5b70">Joe<br>HostFix<br>hello@hostfix.co.nz</p>` +
            `</div></body></html>`;
          const welcomeText = [
            `Hi ${firstName},`,
            `Thanks for your interest in HostFix: fixed-price repairs for holiday homes, done by a checked local tradie. Our target is a tradie on site within 24 hours.`,
            `If your place is in Queenstown, Arrowtown or Wānaka, you can set up your account now. It takes about 2 minutes.`,
            `Set up my account: app.hostfix.co.nz/sign-up`,
            `Add your properties and you're ready the day bookings open. It's free, and no card is needed yet: we'll email you the day we go live, and you add one then. It's only charged when a job is done.`,
            `Somewhere else in New Zealand? We're opening area by area, and we'll email you when yours opens.`,
            `Any questions, just reply to this email.`,
            `Joe\nHostFix\nhello@hostfix.co.nz`,
          ].join("\n\n");
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            signal: AbortSignal.timeout(10000),
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `hostfix-lead-welcome-${saved.id}` },
            body: JSON.stringify({
              from: WELCOME_EMAIL_FROM,
              to: [lead.email],
              reply_to: "hello@hostfix.co.nz",
              subject: "Your HostFix account: set it up in 2 minutes",
              html: welcomeHtml,
              text: welcomeText,
            }),
          });
          if (!response.ok) console.error("Lead welcome email failed", response.status);
        } catch {
          console.error("Lead welcome email failed");
        }
        return Response.json({ ok: true, emailed });
      },
    },
  },
});
