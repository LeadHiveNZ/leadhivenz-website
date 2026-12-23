import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setUpPayouts } from "@/app/actions/tradie";
import { setTestNow } from "@/lib/clock";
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

const noAccess = {
  status: 403,
  body: { error: { type: "invalid_request_error", message: "The provided key 'sk_live_***DI7D' does not have access to account 'acct_test1' (or that account does not exist). Application access may have been revoked." } },
};

beforeEach(async () => {
  setTestNow(MONDAY_10AM);
  requests = [];
  world.failures = [];
  server = http.createServer((req, res) => {
    const line = `${req.method} ${(req.url ?? "").split("?")[0]}`;
    requests.push(line);
    const { status, body } =
      line === "GET /v1/accounts/acct_test1" ? answer
        : line === "POST /v1/accounts" ? { status: 200, body: { id: "acct_live1", object: "account" } }
          : { status: 200, body: { object: "account_link", url: "https://connect.stripe.com/setup/x" } };
    req.resume();
    req.on("end", () => {
      res.writeHead(status, { "content-type": "application/json" });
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
});
