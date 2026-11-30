import { connection } from "next/server";
import { env } from "@/lib/env";
import { syncKeys, websiteSyncSecret } from "@/lib/tradies/website";

/**
 * THE PUBLIC HALF OF THE KEY THE APP SIGNS ITS REQUESTS TO THE WEBSITE WITH (src/lib/tradies/website.ts).
 * A public key is not a secret: it only lets someone CHECK a signature, never make one. It is here so the key the
 * website holds can be read off the running app, and nobody ever has to copy the private half anywhere.
 */
export async function GET() {
  await connection();
  const secret = websiteSyncSecret(env);
  if (!secret) return Response.json({ error: "The link to the website is not switched on." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json({ publicKey: syncKeys(secret).publicKey }, { headers: { "Cache-Control": "no-store" } });
}
