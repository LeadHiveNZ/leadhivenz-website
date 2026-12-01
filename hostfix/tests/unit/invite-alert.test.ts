import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sendQueued } from "@/lib/after";
import { inviteOwnTradie } from "@/lib/clients/own-clients";
import { setTestNow } from "@/lib/clock";
import { testDb } from "./db";
import { liveMarket, makeOwner, makeProperty, MONDAY_10AM } from "./factory";

/**
 * AN INVITE THAT COULD NOT BE TEXTED (DECISIONS.md, 2026-12-01, fifth entry). With no text service connected, an
 * owner's invite to their own tradie fails. The alert to the team carries the invite's own words, which name the
 * owner and hold the link, so a person can send it themselves without hunting for it.
 */
const t = testDb();
beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

describe("an invite that could not be texted", () => {
  it("puts the invite's words, with who invited and the link, in the alert", async () => {
    await liveMarket(t.db);
    const owner = await makeOwner(t.db, { card: "ok" });
    const property = await makeProperty(t.db, owner.ownerId);
    const invited = await inviteOwnTradie(t.db, { ownerId: owner.ownerId, ownerName: "Amanda Murray", property: (await t.db.query<{ id: string; owner_id: string }>("select id, owner_id from public.properties where id = $1::uuid", [property.id])).map((row) => ({ ...property, id: row.id, ownerId: row.owner_id }))[0]!, name: "Kelly Plumbing", phone: "+64273255087", trade: "plumber" });
    expect(invited.ok).toBe(true);
    // On the live site there is no demo mode: a text with no text service fails for good and raises the alert.
    process.env.VERCEL = "1";
    try {
      await sendQueued(t.db);
    } finally {
      delete process.env.VERCEL;
    }
    const alerts = await t.db.query<{ summary: string }>("select summary from public.exceptions where kind = 'message_failed'");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.summary).toContain("A text to +64273255087 did not send (own tradie invite)");
    expect(alerts[0]!.summary).toContain('It said: "HostFix: Amanda Murray wants to book you through HostFix. Sign up: ');
    expect(alerts[0]!.summary).toMatch(/\/i\/[A-Za-z0-9_-]{16,}/);
    expect(alerts[0]!.summary).toContain("Send that to them yourself.");
  });
});
