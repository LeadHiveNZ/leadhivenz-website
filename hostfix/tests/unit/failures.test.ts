import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOUR, setTestNow } from "@/lib/clock";
import { failureAlertContent, reportFailure, resetFailureMemory } from "@/lib/ops/failures";
import { areaForPath, isControlFlow, requestFailure } from "@/lib/ops/request-failures";
import { runTick } from "@/lib/dispatch/tick";
import { emails } from "@/lib/notify/messages";
import { enqueue, flushOutbox, listMessages } from "@/lib/notify/outbox";
import { testDb } from "./db";
import { fakeFetch, jsonReply } from "./helpers";

const t = testDb();
const START = new Date("2026-12-15T01:00:00.000Z");

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_1");
  vi.stubEnv("ALERT_EMAIL_TO", "joe@example.com");
  vi.stubEnv("ALERT_SMS_TO", "");
  setTestNow(START);
  resetFailureMemory();
});
afterEach(() => {
  vi.unstubAllEnvs();
  setTestNow(null);
});

const failure = { area: "Payments" as const, what: "Charging a finished job failed", effect: "The owner was not charged.", error: new Error("card_declined") };

function emailsTo(requests: { url: string; body: string }[]) {
  return requests.filter((request) => request.url.includes("api.resend.com")).map((request) => JSON.parse(request.body) as { subject: string; text: string; to: string[] });
}

describe("reportFailure", () => {
  it("emails Joe in plain words, with the technical reason last", async () => {
    const net = fakeFetch(() => jsonReply({ id: "em_1" }));
    expect(await reportFailure(failure, { db: t.db, fetchImpl: net.fetch })).toBe("sent");
    const [mail] = emailsTo(net.requests);
    expect(mail!.to).toEqual(["joe@example.com"]);
    expect(mail!.subject).toBe("HostFix FAILED: Charging a finished job failed");
    expect(mail!.text).toContain("What it means: The owner was not charged.");
    expect(mail!.text).toContain("Technical reason: card_declined");
    expect(mail!.text).toContain("(NZ time)");
  });

  it("emails the same problem once an hour, then says how many times it happened in between", async () => {
    const net = fakeFetch(() => jsonReply({ id: "em_1" }));
    expect(await reportFailure(failure, { db: t.db, fetchImpl: net.fetch })).toBe("sent");
    setTestNow(new Date(START.getTime() + 10 * 60_000));
    expect(await reportFailure(failure, { db: t.db, fetchImpl: net.fetch })).toBe("held_back");
    expect(await reportFailure(failure, { db: t.db, fetchImpl: net.fetch })).toBe("held_back");
    expect(emailsTo(net.requests)).toHaveLength(1);

    // A different problem is not held back by the first.
    expect(await reportFailure({ ...failure, what: "Something else" }, { db: t.db, fetchImpl: net.fetch })).toBe("sent");

    setTestNow(new Date(START.getTime() + HOUR + 1));
    expect(await reportFailure(failure, { db: t.db, fetchImpl: net.fetch })).toBe("sent");
    const last = emailsTo(net.requests).at(-1)!;
    expect(last.text).toContain("Also happened: 2 more times in the hour before this email");
  });

  it("still sends when the database is down, held back on this server instead", async () => {
    const broken = { query: async () => { throw new Error("db down"); }, tx: async () => { throw new Error("db down"); } } as never;
    const net = fakeFetch(() => jsonReply({ id: "em_1" }));
    expect(await reportFailure(failure, { db: broken, fetchImpl: net.fetch })).toBe("sent");
    expect(await reportFailure(failure, { db: broken, fetchImpl: net.fetch })).toBe("held_back");
  });

  it("never throws, even when Resend refuses", async () => {
    const net = fakeFetch(() => jsonReply({ message: "nope" }, 500));
    expect(await reportFailure(failure, { db: t.db, fetchImpl: net.fetch })).toBe("not_sent");
  });

  it("never puts a code in the text message beyond the plain words", () => {
    const content = failureAlertContent(failure, START, 0);
    expect(content.sms).toBe("HostFix FAILED: Charging a finished job failed. The owner was not charged.");
  });
});

describe("crashes caught by Next.js", () => {
  it("leaves out redirects and not found", () => {
    expect(isControlFlow(Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/app;307;" }))).toBe(true);
    expect(isControlFlow(Object.assign(new Error("x"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }))).toBe(true);
    expect(isControlFlow(new Error("relation does not exist"))).toBe(false);
  });

  it("names the part of the app from the page", () => {
    expect(areaForPath("/sign-in/code")).toBe("Sign-in");
    expect(areaForPath("/sign-up?market=queenstown")).toBe("Owner sign-up and properties");
    expect(areaForPath("/app/properties/new")).toBe("Owner sign-up and properties");
    expect(areaForPath("/app/jobs/new")).toBe("Bookings and jobs");
    expect(areaForPath("/app/billing")).toBe("Payments");
    expect(areaForPath("/o/abc")).toBe("Bookings and jobs");
    expect(areaForPath("/tradie/jobs/1")).toBe("Bookings and jobs");
    expect(areaForPath("/tradie/profile")).toBe("Tradie app");
    expect(areaForPath("/api/stripe/webhook")).toBe("Payments");
    expect(areaForPath("/admin/queue")).toBe("Admin");
    expect(areaForPath("/")).toBe("The app");
  });

  it("says a button crashed, keyed by the code file so one broken button is one email an hour", () => {
    const made = requestFailure(new Error("boom"), { path: "/app/properties/new?x=1", method: "POST" }, { routePath: "/app/properties/new", routeType: "action" });
    expect(made.what).toBe("A button on /app/properties/new crashed");
    expect(made.area).toBe("Owner sign-up and properties");
    expect(made.key).toBe("request:action:/app/properties/new");
  });
});

describe("where the alerts are wired in", () => {
  it("a timer step that fails tells the hook, and the other steps still run", async () => {
    const failed: string[] = [];
    // The tidy-up step's query fails; everything else reaches the real database.
    const flaky = {
      query: (sql: string, params?: unknown[]) => (sql.includes("public.rate_limits") ? Promise.reject(new Error("db hiccup")) : t.db.query(sql, params as never)),
      tx: <T,>(fn: (db: never) => Promise<T>) => t.db.tx(fn as never),
    } as unknown as typeof t.db;
    const report = await runTick(flaky, {
      gatewayFor: () => null,
      log: { error: () => {} },
      onStepFailed: async (name) => { failed.push(name); },
    });
    expect(failed).toEqual(["files_cleared"]);
    expect(report["offers_moved_on"]).toBeTypeOf("number");
  });

  it("a sign-in email that fails is reported on its first try", async () => {
    await enqueue(t.db, { channel: "email", to: "olive@example.com", template: "sign_in_code", subject: "Your code", body: "Your code is 123456" });
    const net = fakeFetch((request) => (request.url.includes("api.resend.com") && request.body.includes("olive@example.com") ? jsonReply({ message: "down" }, 500) : jsonReply({ id: "em_2" })));
    await flushOutbox(t.db, { fetchImpl: net.fetch, log: { error: () => {} } });
    const alert = emailsTo(net.requests).find((mail) => mail.subject.startsWith("HostFix FAILED"));
    expect(alert?.subject).toBe("HostFix FAILED: A sign-in email did not send");
    // The code itself never travels in the alert.
    expect(alert?.text).not.toContain("123456");
  });

  it("a sign-in email goes out with its code, and the message log keeps neither the code nor the link", async () => {
    const mail = emails.signInCode("654321", "https://app.hostfix.co.nz/s/Abc23Def45");
    await enqueue(t.db, { channel: "email", to: "olive@example.com", template: "sign_in_code", subject: mail.subject, body: mail.body });
    const net = fakeFetch(() => jsonReply({ id: "em_3" }));
    await flushOutbox(t.db, { fetchImpl: net.fetch });
    expect(emailsTo(net.requests)[0]?.subject).toContain("654321");
    const [stored] = await t.db.query<{ subject: string; body: string }>("select subject, body from public.notifications");
    expect(`${stored!.subject} ${stored!.body}`).not.toMatch(/654321|Abc23Def45/);
    // One stored before the fix, with its code still in it, is blanked on the screen too.
    await t.db.query("update public.notifications set subject = $1, body = $2", [mail.subject, mail.body]);
    const [shown] = await listMessages(t.db);
    expect(`${shown!.subject} ${shown!.body}`).not.toMatch(/654321|Abc23Def45/);
  });
});
