import { createFileRoute } from "@tanstack/react-router";

/**
 * GET /api/app-tradie-signups
 * Lovable path: src/routes/api/app-tradie-signups.ts
 *
 * Gives the HostFix app (app.hostfix.co.nz) the tradies who signed the agreement on /tradies/join, so the team can
 * bring each one into the app. Only the app can read it: every request carries a time and a signature made with a
 * private key that only the app holds. The key below is the matching PUBLIC key, which is not a secret, so this
 * site holds no password for it. A request with no signature, a wrong one, or one more than five minutes old gets 401.
 *
 * Each sign-up comes with a link to its insurance certificate (and record check, if uploaded) that works for ten
 * minutes: long enough for the app to copy the file, no longer.
 */
const APP_PUBLIC_KEY = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEejwpuA9vMJ4tOCdsUQTeY6j6yVss1FqNEI2txbkEV/5ScpTduy+QrK/fu1eklLDSvl/Ao65TWDknvNGFIIsWFg==";
const PURPOSE = "hostfix-app-sync:tradie-signups";
const MAX_AGE_SECONDS = 300;
const BUCKET = "tradie-docs";
const LINK_SECONDS = 600;

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const text = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

async function signedByTheApp(request: Request): Promise<boolean> {
  const time = request.headers.get("x-hostfix-time") ?? "";
  const signature = request.headers.get("x-hostfix-signature") ?? "";
  if (!/^\d{9,11}$/.test(time) || !/^[A-Za-z0-9_-]{80,100}$/.test(signature)) return false;
  if (Math.abs(Date.now() / 1000 - Number(time)) > MAX_AGE_SECONDS) return false;
  try {
    const key = await crypto.subtle.importKey("spki", fromBase64(APP_PUBLIC_KEY), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, fromBase64(signature), new TextEncoder().encode(`${PURPOSE}:${time}`));
  } catch {
    return false;
  }
}

const NO_STORE = { "cache-control": "no-store" };

export const Route = createFileRoute("/api/app-tradie-signups")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await signedByTheApp(request))) return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin
            .from("tradie_signups")
            .select(
              "id, created_at, signed_at, full_name, business_name, phone, email, gst_registered, gst_number, trades, towns, areas, work_days, hours_from, hours_to, licences, lbp_number, insurer, policy_number, insurance_expiry, insurance_file_path, record_file_path, record_requested, agreement_version, agreement_sha256, signature_name",
            )
            .order("created_at", { ascending: true })
            .limit(500);
          if (error) throw new Error(error.message);
          const link = async (path: string | null) => {
            if (!path) return null;
            const { data: signed } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
            return signed?.signedUrl ?? null;
          };
          const signups = await Promise.all(
            (data ?? []).map(async ({ insurance_file_path, record_file_path, ...row }) => ({
              ...row,
              insurance_url: await link(insurance_file_path),
              record_url: await link(record_file_path),
            })),
          );
          return Response.json({ signups }, { headers: NO_STORE });
        } catch (error) {
          console.error("app-tradie-signups failed:", error instanceof Error ? error.message : error);
          return Response.json({ error: "Could not read the sign-ups" }, { status: 500, headers: NO_STORE });
        }
      },
    },
  },
});
