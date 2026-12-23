import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openPayoutAccount, setUpPayouts } from "@/app/actions/tradie";
import { addHours, setTestNow } from "@/lib/clock";
import { runTick } from "@/lib/dispatch/tick";
import type { PaymentsGateway } from "@/lib/payments/gateway";
import { createStripeGateway } from "@/lib/payments/stripe-gateway";
import { getTradie, savePayoutAccount } from "@/lib/tradies/service";
import { testDb } from "./db";
import { liveMarket, makeTradie, MONDAY_10AM } from "./factory";

/**
 * "Add bank details" after Stripe went from test to live (DECISIONS.md, 2026-12-23). The whole button is run
 * against a stand-in Stripe that answers with the words the live one gave on 23 Dec 2026.
 */

const world = vi.hoisted(() => ({ db: null as unknown, tradieId: "", gateway: null as unknown, failures: [] as string[] }));
vi.mock("next/cache", async (original) => ({ ...(await original<typeof import("next/cache")>()), revalidatePath: () => {} }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); },
}));
vi.mock("@/lib/db", async (original) => ({ ...(await original<typeof import("@/lib/db")>()), getDb: async () => world.db }));
vi.mock("@/lib/auth/current", async (original) => ({
  ...(await original<typeof import("@/lib/auth/current")>()),
  requireTradie: async () => ({ tradieId: world.tradieId }),
}));
vi.mock("@/lib/payments", async (original) => ({ ...(await original<typeof import("@/lib/payments")>()), paymentsFor: () => world.gateway as PaymentsGateway }));
vi.mock("@/lib/ops/failures", async (original) => ({
  ...(await original<typeof import("@/lib/ops/failures")>()),
  reportFailure: async (failure: { what: string }) => { world.failures.push(failure.what); },
}));

const t = testDb();
let server: http.Server;
let requests: string[];
let answer: { status: number; body: unknown };
/** What Stripe says to making a new account, given the request's idempotency key. */
let create: (key: string) => { status: number; body: unknown; headers?: Record<string, string> };
let keys: string[];

const noAccess = {
  status: 403,
  body: { error: { type: "invalid_request_error", message: "The provided key 'sk_live_***DI7D' does not have access to account 'acct_test1' (or that account does not exist). Application access may have been revoked." } },
};

/** Stripe's words on the live key, 23 Dec 2026. */
const notApproved = {
  error: { type: "invalid_request_error", message: "Creating live connected accounts requires an approved Connect platform setup. Go to https://dashboard.stripe.com/connect/accounts/overview to check your setup status. Complete any remaining tasks, and if you haven't submitted your setup, follow the Dashboard prompt to submit it." },
};

beforeEach(async () => {
  setTestNow(MONDAY_10AM);
  requests = [];
  keys = [];
  create = () => ({ status: 200, body: { id: "acct_live1", object: "account" } });
  world.failures = [];
  server = http.createServer((req, res) => {
    const line = `${req.method} ${(req.url ?? "").split("?")[0]}`;
    requests.push(line);
    if (line === "POST /v1/accounts") keys.push(String(req.headers["idempotency-key"]));
    const { status, body, headers = {} }: { status: number; body: unknown; headers?: Record<string, string> } =
      line === "GET /v1/accounts/acct_test1" || line === "POST /v1/accounts/acct_test1/login_links" ? answer
        : line === "POST /v1/accounts" ? create(keys.at(-1)!)
          : { status: 200, body: { object: "account_link", url: "https://connect.stripe.com/setup/x" } };
    req.resume();
    req.on("end", () => {
      res.writeHead(status, { "content-type": "application/json", ...headers });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  vi.stubEnv("STRIPE_TEST_SERVER", `http://127.0.0.1:${port}`);
  await liveMarket(t.db);
  const tradie = await makeTradie(t.db, { slot: 1, trades: ["electrician"], name: "Sparky" });
  world.db = t.db;
  world.tradieId = tradie.tradieId;
  world.gateway = createStripeGateway({ country: "NZ", secretKey: `sk_test_payout_${port}`, webhookSecret: null, mode: "test" });
  await savePayoutAccount(t.db, tradie.tradieId, { provider: "stripe", accountId: "acct_test1", payoutsEnabled: false });
});
afterEach(async () => {
  setTestNow(null);
  vi.unstubAllEnvs();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

const press = () => setUpPayouts({}, new FormData());
const savedAccount = async () => (await getTradie(t.db, world.tradieId))!.payoutAccountId;

describe("a tradie presses Add bank details", () => {
  it("an account from the test area is replaced, and they land on Stripe's page", async () => {
    answer = noAccess;
    await expect(press()).rejects.toThrow("REDIRECT https://connect.stripe.com/setup/x");
    expect(requests).toEqual(["GET /v1/accounts/acct_test1", "POST /v1/accounts", "POST /v1/account_links"]);
    expect(await savedAccount()).toBe("acct_live1");
    expect(world.failures).toEqual([]);
  });

  it("an account Stripe knows is kept", async () => {
    answer = { status: 200, body: { id: "acct_test1", object: "account", payouts_enabled: false } };
    await expect(press()).rejects.toThrow("REDIRECT");
    expect(requests).not.toContain("POST /v1/accounts");
    expect(await savedAccount()).toBe("acct_test1");
  });

  it("a key short of a permission replaces nothing, and Joe is told", async () => {
    answer = { status: 403, body: { error: { type: "invalid_request_error", message: "The provided key 'rk_live_***' does not have the required permissions for this endpoint on account 'acct_1'." } } };
    expect(await press()).toEqual({ message: "The bank details page could not be opened just now. Please try again." });
    expect(requests).not.toContain("POST /v1/accounts");
    expect(await savedAccount()).toBe("acct_test1");
    expect(world.failures).toHaveLength(1);
  });

  it("an account that can already be paid is never replaced", async () => {
    await savePayoutAccount(t.db, world.tradieId, { provider: "stripe", accountId: "acct_test1", payoutsEnabled: true });
    answer = noAccess;
    expect(await press()).toHaveProperty("message");
    expect(await savedAccount()).toBe("acct_test1");
  });

  it("before Stripe has approved HostFix, they are told it is not open yet, and Joe is told what to finish", async () => {
    answer = noAccess;
    create = () => ({ status: 400, body: notApproved });
    const result = await press();
    expect(result.message).toMatch(/^Bank details can't be added just yet\. Nothing is wrong at your end/);
    expect(world.failures).toEqual(["Stripe has not approved HostFix to pay tradies yet"]);
    expect(await savedAccount()).toBe("acct_test1");
  });

  it("once approved, Stripe repeating yesterday's refusal for the old key does not stop them", async () => {
    answer = noAccess;
    create = (key) => (key === `hostfix-account-${world.tradieId}`
      ? { status: 400, body: notApproved, headers: { "idempotent-replayed": "true" } }
      : { status: 200, body: { id: "acct_live1", object: "account" } });
    await expect(press()).rejects.toThrow("REDIRECT https://connect.stripe.com/setup/x");
    expect(new Set(keys).size).toBe(2);
    expect(await savedAccount()).toBe("acct_live1");
    expect(world.failures).toEqual([]);
  });

  it("a first refusal is not asked again", async () => {
    answer = noAccess;
    create = () => ({ status: 400, body: { error: { type: "invalid_request_error", message: "Something else" } } });
    expect((await press()).message).toMatch(/could not be opened just now/);
    expect(keys).toHaveLength(1);
  });
});

describe("a tradie already marked as ready to be paid", () => {
  const tick = () => runTick(t.db, { gatewayFor: () => world.gateway as PaymentsGateway, log: { error: () => {} } });
  const ready = async () => (await getTradie(t.db, world.tradieId))!.payoutsEnabled;
  const queued = () => t.db.query<{ summary: string }>("select summary from public.exceptions where tradie_id = $1::uuid and status = 'open' and dedupe_key like 'payouts_stopped:%'", [world.tradieId]);
  beforeEach(async () => {
    await savePayoutAccount(t.db, world.tradieId, { provider: "stripe", accountId: "acct_test1", payoutsEnabled: true });
    setTestNow(addHours(MONDAY_10AM, 25));
  });

  it("with an account from the test area is marked not ready, the team is told once, and they can add it again", async () => {
    answer = noAccess;
    await tick();
    expect(await ready()).toBe(false);
    expect((await queued()).map((row) => row.summary)).toEqual([expect.stringContaining("Sparky was marked as ready to be paid")]);
    setTestNow(addHours(MONDAY_10AM, 27));
    await tick();
    expect(await queued()).toHaveLength(1);
    await expect(press()).rejects.toThrow("REDIRECT https://connect.stripe.com/setup/x");
    expect(await savedAccount()).toBe("acct_live1");
  });

  it("whose payouts Stripe has stopped is marked not ready, and is ready again by itself once Stripe says so", async () => {
    answer = { status: 200, body: { id: "acct_test1", object: "account", payouts_enabled: false } };
    await tick();
    expect(await ready()).toBe(false);
    expect((await queued())[0]!.summary).toContain("has stopped paying out to Sparky");
    answer = { status: 200, body: { id: "acct_test1", object: "account", payouts_enabled: true, capabilities: { transfers: "active" } } };
    setTestNow(addHours(MONDAY_10AM, 27));
    await tick();
    expect(await ready()).toBe(true);
    expect(await savedAccount()).toBe("acct_test1");
  });

  it("stays ready through an outage, and is asked about once a day at most", async () => {
    answer = { status: 403, body: { error: { type: "invalid_request_error", message: "The provided key does not have the required permissions for this endpoint." } } };
    await tick();
    expect(await ready()).toBe(true);
    expect(await queued()).toHaveLength(0);
    requests = [];
    setTestNow(addHours(MONDAY_10AM, 30));
    await tick();
    expect(requests).toEqual([]);
  });

  it("who opens their payouts page with a test-area account is told to add it again, not that this is the demo", async () => {
    answer = noAccess;
    const result = await openPayoutAccount({}, new FormData());
    expect(result.message).toMatch(/need to be added again/);
    expect(await ready()).toBe(false);
    expect(world.failures).toEqual([]);
  });
});
