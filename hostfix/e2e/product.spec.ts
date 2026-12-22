import { devices, expect, test, type Page } from "@playwright/test";
import { E2E } from "../playwright.config";

/**
 * THE PRODUCT, END TO END, in a real browser at phone size.
 *
 * These run against the copy of the site that starts with the made-up sample
 * business (see src/lib/demo/sample.ts): three owners, a property manager on
 * Portfolio, five tradies and nine jobs at different points. Each test picks up one of those and carries it
 * through the way a real person would, pressing the real buttons.
 *
 * They run one after another and share the same data, in this order.
 */

const BASE = E2E.demoUrl;

test.describe.configure({ mode: "serial" });

/** A tiny real picture, to use wherever a photo is needed. */
const PHOTO = {
  name: "photo.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"),
};

/**
 * Text that is on screen. Next.js keeps the page you came from in the
 * background, hidden, so a check that something is NOT shown has to look at
 * what is visible only.
 */
function shown(page: Page, text: string | RegExp) {
  return page.getByText(text).filter({ visible: true });
}

/** Waits until the page has finished loading its content (the grey placeholder blocks are gone). */
async function ready(page: Page) {
  await expect(page.locator('[role="status"].animate-pulse')).toHaveCount(0);
}

async function open(page: Page, path: string) {
  await page.goto(`${BASE}${path}`);
  await ready(page);
}

/** Signs in as one of the sample people from the demo menu. */
async function be(page: Page, label: string) {
  await open(page, "/demo");
  await page.locator("form", { hasText: label }).first().getByRole("button", { name: "Be them" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/demo"));
  await ready(page);
}

async function signOut(page: Page) {
  await page.context().clearCookies();
}

/** The texts on one sample person's pretend phone, oldest first. */
async function phone(page: Page, who: string) {
  await open(page, `/demo/phone?who=${who}`);
  return page.locator("p.rounded-2xl");
}

test("a tradie takes a job from the link in a text, without signing in, and finishes it", async ({ page }) => {
  const texts = await phone(page, "dave");
  const offer = texts.filter({ hasText: "Dripping tap" }).last();
  await expect(offer).toContainText(": NZ$200, by");
  await expect(offer).toContainText("Reply STOP to opt out");
  await expect(offer).not.toContainText("Lake Esplanade");
  await offer.locator('a[href^="/o/"]').click();
  await ready(page);

  // Before accepting: what it pays and where roughly, but not the address or how to get in.
  await expect(page.getByRole("heading", { name: "Dripping tap or tap washer" })).toBeVisible();
  await expect(shown(page, "NZ$200").first().first()).toBeVisible();
  await expect(shown(page, "14B Lake Esplanade")).toHaveCount(0);
  await expect(shown(page, "code 4821")).toHaveCount(0);

  // A normal job: the tradie accepts by choosing when they will be there (DECISIONS.md, 2026-11-18).
  // Passing never counts against them, and the page says so.
  await expect(shown(page, /Passing never counts against you/).first()).toBeVisible();
  await page.getByRole("button", { name: /^Accept: / }).first().click();
  await page.waitForURL(/yours=1/);
  await ready(page);
  await expect(shown(page, "The job is yours").first()).toBeVisible();
  await expect(shown(page, "14B Lake Esplanade, Queenstown 9300").first()).toBeVisible();
  await expect(shown(page, /code 4821/).first()).toBeVisible();

  // The tradie's phone is at the door of Lakeview Apartment, on the property's pin (src/lib/demo/sample.ts).
  await page.context().grantPermissions(["geolocation"], { origin: BASE });
  await page.context().setGeolocation({ latitude: -45.0336, longitude: 168.6551 });

  // Arrived needs a before photo, taken in the app (DECISIONS.md, 2026-11-19). The photo button opens the camera.
  const arrival = page.locator("form", { has: page.getByRole("button", { name: "I have arrived" }) });
  await expect(arrival.locator('input[type="file"]')).toHaveAttribute("capture", "environment");
  await arrival.getByRole("button", { name: "I have arrived" }).click();
  await expect(arrival.locator('[role="alert"]')).toContainText('Take at least one "before" photo of the problem first');
  await arrival.locator('input[type="file"]').setInputFiles(PHOTO);
  await expect(arrival.locator('img[alt="Photo added"]')).toBeVisible();
  await arrival.getByRole("button", { name: "I have arrived" }).click();
  await page.waitForURL(/here=1/);
  await ready(page);

  // Parts on a menu job (DECISIONS.md, 2026-11-23): a tap cartridge picked from the price list, which fills in its name and
  // NZ$31.41; the tradie changes the price to their own, NZ$45, inside the no-ask limit.
  await page.getByText("Add parts", { exact: true }).filter({ visible: true }).first().click();
  const parts = page.locator("form", { has: page.getByRole("button", { name: "Add parts" }) });
  await parts.locator("#part-0-item").selectOption({ label: "Mixer tap cartridge (40 mm), NZ$31.41" });
  await expect(parts.locator("#part-0-name")).toHaveValue("Mixer tap cartridge (40 mm)");
  await expect(parts.locator("#part-0-price")).toHaveValue("31.41");
  await parts.locator("#part-0-price").fill("45");
  await parts.getByRole("button", { name: "Add parts" }).click();
  await page.waitForURL(/parts=go/);
  await ready(page);
  await expect(shown(page, "Parts added").first()).toBeVisible();

  // A job cannot be finished without an after photo.
  const finish = page.locator("form", { has: page.getByRole("button", { name: "Job done" }) });
  await finish.getByRole("button", { name: "Job done" }).click();
  await expect(finish.locator('[role="alert"]')).toContainText('Add at least one "after" photo of the finished work.');

  await finish.locator('input[type="file"]').setInputFiles(PHOTO);
  await expect(finish.locator('img[alt="Photo added"]')).toBeVisible();
  await finish.getByLabel("What did you do?").fill("Replaced the tap washer. No drip after ten minutes.");
  await finish.getByRole("button", { name: "Job done" }).click();
  await page.waitForURL(/done=1/);
  await ready(page);
  await expect(shown(page, "Job finished. Thank you.").first()).toBeVisible();
  // Finished a few seconds after arriving: under the 10 minutes expected, so the payment waits for the owner to confirm.
  // NZ$200 for the job and the cartridge's NZ$45 less 3% (NZ$1.35): NZ$243.65.
  await expect(shown(page, /NZ\$243\.65 is waiting for the owner to confirm the job, because job done came 0 minutes after arrived/).first()).toBeVisible();

  // The owner was texted at each step, charged the fixed price, and asked to check the job, neutrally.
  const owner = await phone(page, "sam");
  await expect(owner.filter({ hasText: /booked for Lakeview Ap\.\.\., between/ }).last()).toBeVisible();
  await expect(owner.filter({ hasText: "has arrived at Lakeview Apartment. Not there? Tell us:" }).last()).toBeVisible();
  await expect(owner.filter({ hasText: "needs Mixer tap cartridge..., NZ$45, within your NZ$150 limit." })).toHaveCount(1);
  // Job done (with a question) now goes by email to an owner with an email address; the demo phone shows it too.
  const check = owner.filter({ hasText: "is done. We couldn't confirm how long the job took. Check?" });
  await expect(check).toHaveCount(1);

  // Opening the link changes nothing. The owner sees the before and after photos side by side, and presses the button.
  await check.locator('a[href^="/j/"]').click();
  await ready(page);
  await expect(shown(page, "Can you check this job?").first()).toBeVisible();
  await expect(page.locator('img[alt^="Before photo"]').filter({ visible: true })).toHaveCount(1);
  await expect(page.locator('img[alt^="After photo"]').filter({ visible: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Yes, it’s fixed" }).click();
  await page.waitForURL(/confirmed=1/);
  await ready(page);
  await expect(shown(page, "Thanks for confirming").first()).toBeVisible();
  await expect(shown(page, "Can you check this job?")).toHaveCount(0);
});

test("an owner answers a quote from the link in their text, without signing in", async ({ page }) => {
  const texts = await phone(page, "sam");
  const quote = texts.filter({ hasText: "quoted NZ$695 for more work" }).last();
  await quote.locator('a[href^="/j/"]').click();
  await ready(page);

  await expect(shown(page, "A quote needs your answer").first()).toBeVisible();
  await expect(shown(page, "Replace the leaking shower mixer and the section of pipe behind it").first().first()).toBeVisible();
  await page.getByRole("button", { name: "Yes, go ahead · NZ$695" }).click();
  await page.waitForURL(/answered=1/);
  await ready(page);
  await expect(shown(page, "Thanks, the tradie has been told").first()).toBeVisible();

  const tradie = await phone(page, "mere");
  await expect(tradie.filter({ hasText: "the owner approved your NZ$695 quote. Go ahead." })).toHaveCount(1);
});

test("a guest's report waits for the owner's yes, and the guest never sees a price", async ({ page }) => {
  await be(page, "Sam Taylor");
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Lakeview Apartment/ }).click();
  await ready(page);
  await page.getByRole("link", { name: "Print the QR card" }).click();
  await page.waitForURL(/\/card$/);
  await ready(page);
  // The address printed under the QR code, without the site's name in front.
  const printed = await page.locator("p.break-all").filter({ visible: true }).first().innerText();
  const guestPath = `/${printed.split("/").slice(1).join("/")}`;
  expect(guestPath).toMatch(/^\/r\/[A-Za-z0-9]{20}$/);

  // The guest has no account and is not signed in.
  await signOut(page);
  await open(page, guestPath);
  await expect(page.getByRole("heading", { name: "Something not working?" })).toBeVisible();
  await expect(shown(page, "In danger? Call 111 first").first()).toBeVisible();
  await page.getByRole("button", { name: /Plumbing/ }).click();
  await expect(page.getByRole("radio", { name: "Toilet seat or cistern parts" })).toBeVisible();
  await expect(shown(page, /NZ\$\d/)).toHaveCount(0);

  // A name that is too short is turned back, with the chosen job kept.
  await page.getByRole("radio", { name: "Toilet seat or cistern parts" }).click();
  await page.getByLabel("Your name").fill("G");
  await page.getByRole("button", { name: "Report it" }).click();
  await expect(page.locator('form [role="alert"]').first()).toContainText("Please check the highlighted fields.");
  await expect(page.getByRole("radio", { name: "Toilet seat or cistern parts" })).toHaveAttribute("aria-checked", "true");

  await page.getByLabel("Your name").fill("Gus Guest");
  await page.getByRole("button", { name: "Report it" }).click();
  await page.waitForURL(/\/sent\?w=owner/);
  await ready(page);
  await expect(shown(page, "Your host has been told and will arrange the fix.").first()).toBeVisible();

  // Nobody has been sent. The owner is asked first.
  await be(page, "Sam Taylor");
  const waiting = page.getByRole("link", { name: /Toilet seat or cistern parts/ });
  await expect(waiting).toContainText("Waiting for your go-ahead");
  await waiting.click();
  await ready(page);
  await expect(shown(page, "Gus Guest reported this from the QR card").first()).toBeVisible();
  await page.getByRole("button", { name: /Yes, send a tradie · NZ\$225/ }).click();
  await page.waitForURL(/sent=1/);
  await ready(page);
  await expect(shown(page, "Finding a tradie").first().first()).toBeVisible();
});

test("the dispatcher gives a job nobody accepted to a tradie they have rung", async ({ page }) => {
  await be(page, "Maria (dispatcher)");
  const item = page.locator("li", { hasText: "nobody accepted" }).first();
  await expect(item).toContainText("Lock re-key or replace");
  await expect(item).toContainText("What to do:");
  await item.getByRole("link", { name: /Open job/ }).click();
  await ready(page);

  await page.getByLabel("Give the job to").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Assign this tradie" }).click();
  await page.waitForURL(/did=assigned/);
  await ready(page);
  await expect(shown(page, "Assigned. The tradie and the owner have both been texted.").first()).toBeVisible();
  await expect(shown(page, "Tradie booked").first().first()).toBeVisible();

  await open(page, "/admin/queue");
  await expect(page.locator("li", { hasText: "nobody accepted" })).toHaveCount(0);

  const tradie = await phone(page, "andy");
  await expect(tradie.filter({ hasText: /job \d+ is yours\. The address and access notes are here:/ }).last()).toBeVisible();
});

test("a tapped kind of problem shows its jobs on screen, and the search finds a job by everyday words", async ({ page }) => {
  await be(page, "Sam Taylor");
  await open(page, "/app/jobs/new");
  await page.getByRole("link", { name: /Lakeview Apartment/ }).click();
  await ready(page);
  await page.getByRole("button", { name: /Roof and gutters/ }).click();
  await expect(page.getByRole("radio", { name: /Gutter clean, single storey/ })).toBeInViewport();
  await expect(page.getByRole("button", { name: /Plumbing/ })).toHaveCount(0);
  await page.getByRole("button", { name: "See all" }).click();
  await page.getByLabel("Search for a job").fill("aircon");
  await page.getByRole("radio", { name: /Heat pump fault diagnosis/ }).click();
  await expect(page.getByRole("button", { name: "Send a tradie" })).toBeInViewport();
});

test("an offer nobody answers moves on to the backup after 15 minutes", async ({ page }) => {
  await be(page, "Sam Taylor");
  await open(page, "/app/jobs/new");
  await page.getByRole("link", { name: /Lakeview Apartment/ }).click();
  await ready(page);
  await page.getByRole("button", { name: /Plumbing/ }).click();
  await page.getByRole("radio", { name: /Running toilet or cistern repair/ }).click();
  await expect(shown(page, "NZ$235").last().first()).toBeVisible();
  await expect(shown(page, "Call-out and first hour").first()).toBeVisible();
  // Sending without saying whether a guest is staying asks that first.
  await page.getByRole("button", { name: "Send a tradie" }).click();
  await expect(shown(page, "One quick answer first").first()).toBeVisible();
  await page.getByRole("radio", { name: "No", exact: true }).click();
  await page.getByRole("button", { name: "Send a tradie" }).click();
  await page.waitForURL(/sent=1/);
  const jobUrl = page.url().split("?")[0]!;
  const jobId = jobUrl.split("/").pop()!;

  await open(page, "/demo");
  await page.getByRole("button", { name: "Skip 15 minutes" }).click();
  await page.waitForURL(/skipped=15/);

  await be(page, "Maria (dispatcher)");
  await open(page, `/admin/jobs/${jobId}`);
  await expect(page.getByRole("heading", { name: "Who was offered it" })).toBeVisible();
  await expect(page.locator("li", { hasText: "Dave's Plumbing & Gas" }).filter({ hasText: "First choice" })).toContainText("Ran out");
  await expect(page.locator("li", { hasText: "Lakes Plumbing" }).filter({ hasText: "Backup" })).toContainText("Waiting for an answer");
});

test("a property manager pays one retainer for the whole portfolio", async ({ page }) => {
  // Hana manages ten properties on Portfolio (DECISIONS.md): the 10-24 band, NZ$600 a month, one payment for all ten.
  await be(page, "Hana Moore (manager)");
  await open(page, "/app/billing");
  await expect(shown(page, "NZ$600 a month (10 to 24 properties)").first()).toBeVisible();
  await expect(shown(page, "Properties on it").first()).toBeVisible();
  // Each property is covered by the retainer, with nothing to pay or choose on its own.
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Fernhill Loft/ }).click();
  await page.waitForURL(/\/app\/properties\/[0-9a-f-]{36}$/);
  await ready(page);
  await expect(shown(page, "Portfolio: covered by your one monthly retainer").first()).toBeVisible();
  await expect(shown(page, "Change plan")).toHaveCount(0);
});

test("people only see their own data", async ({ page, request }) => {
  // Collect the address of one of Sam's jobs, one of his properties and one of his photos.
  await be(page, "Sam Taylor");
  await open(page, "/app/jobs");
  await page.getByRole("link", { name: /Blocked toilet, sink or shower drain/ }).click();
  await page.waitForURL(/\/app\/jobs\/[0-9a-f-]{36}$/);
  await ready(page);
  const jobPath = new URL(page.url()).pathname;
  const jobId = jobPath.split("/").pop()!;
  const photoPath = await page.locator('img[src^="/files/"]').first().getAttribute("src");
  expect(photoPath).toMatch(/^\/files\/[0-9a-f-]{36}$/);
  expect((await page.request.get(`${BASE}${photoPath}`)).status()).toBe(200);
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Lakeview Apartment/ }).click();
  await page.waitForURL(/\/app\/properties\/[0-9a-f-]{36}$/);
  await ready(page);
  const propertyPath = new URL(page.url()).pathname;
  await open(page, `${propertyPath}/card`);
  const printed = await page.locator("p.break-all").filter({ visible: true }).first().innerText();
  const guestPath = `/${printed.split("/").slice(1).join("/")}`;

  // Sam's card is fine, so his home screen has no payment warning.
  await open(page, "/app");
  await expect(shown(page, /We could not charge your card/)).toHaveCount(0);

  // And one of the Portfolio manager's properties.
  await be(page, "Hana Moore (manager)");
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Jacks Point Villa/ }).click();
  await page.waitForURL(/\/app\/properties\/[0-9a-f-]{36}$/);
  await ready(page);
  const managedPath = new URL(page.url()).pathname;

  // Sam's heat pump job is flagged (the Job done tap gave no location), waiting for him to check.
  await be(page, "Sam Taylor");
  await open(page, "/app/jobs");
  await page.getByRole("link", { name: /Heat pump/ }).click();
  await page.waitForURL(/\/app\/jobs\/[0-9a-f-]{36}$/);
  await ready(page);
  await expect(shown(page, "Can you check this job?").first()).toBeVisible();
  await expect(shown(page, "We couldn't confirm the tradie's location for this job. Can you check the photos and confirm it's fixed?").first()).toBeVisible();
  const flaggedPath = new URL(page.url()).pathname;

  // Another owner cannot open any of them. Her own home screen warns her about her own unpaid job, and only that.
  await be(page, "Priya Patel");
  await expect(shown(page, "We could not charge your card for job 1004")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "check or change your card" })).toHaveAttribute("href", "/app/billing");
  for (const path of [jobPath, flaggedPath, propertyPath, `${propertyPath}/card`, managedPath]) {
    await open(page, path);
    await expect(page.getByRole("heading", { name: "We can't find that page." })).toBeVisible();
    await expect(shown(page, "Lakeview Apartment")).toHaveCount(0);
    await expect(shown(page, "Jacks Point Villa")).toHaveCount(0);
  }
  // Her billing page shows no one else's Portfolio.
  await open(page, "/app/billing");
  await expect(shown(page, "Properties on it")).toHaveCount(0);
  expect((await page.request.get(`${BASE}${photoPath}`)).status()).toBe(404);
  await open(page, "/app/jobs");
  await expect(shown(page, "Lakeview Apartment")).toHaveCount(0);
  await expect(shown(page, "Fernhill Studio").first().first()).toBeVisible();

  // A tradie's insurance certificate opens for them, and for nobody else but staff.
  await be(page, "Mere (plumber)");
  await open(page, "/tradie/profile");
  const certificatePath = await page.getByRole("link", { name: "Current certificate" }).filter({ visible: true }).getAttribute("href");
  expect(certificatePath).toMatch(/^\/files\/[0-9a-f-]{36}$/);
  expect((await page.request.get(`${BASE}${certificatePath}`)).status()).toBe(200);
  await be(page, "Sam Taylor");
  expect((await page.request.get(`${BASE}${certificatePath}`)).status()).toBe(404);

  // A tradie who is not on the job cannot open it, or its photos, or an owner's or the team's pages.
  await be(page, "Lena (handyman)");
  expect((await page.request.get(`${BASE}${certificatePath}`)).status()).toBe(404);
  await open(page, `/tradie/jobs/${jobId}`);
  await expect(page.getByRole("heading", { name: "We can't find that page." })).toBeVisible();
  expect((await page.request.get(`${BASE}${photoPath}`)).status()).toBe(404);
  await page.goto(`${BASE}${jobPath}`);
  await expect(page).toHaveURL(`${BASE}/tradie`);
  await page.goto(`${BASE}/admin/queue`);
  await expect(page).toHaveURL(`${BASE}/admin`);
  await page.goto(`${BASE}/admin/jobs/${jobId}`);
  await expect(page).toHaveURL(`${BASE}/admin`);
  // The chargeback evidence pack (DECISIONS.md, 2026-11-20) is for the team only.
  await page.goto(`${BASE}/admin/jobs/${jobId}/evidence`);
  await expect(page).toHaveURL(`${BASE}/admin`);

  // The dispatcher sees jobs but not prices, markets, staff or the numbers.
  await be(page, "Maria (dispatcher)");
  await open(page, `/admin/jobs/${jobId}`);
  await expect(shown(page, "Lakeview Apartment").first().first()).toBeVisible();
  // A parts receipt opens for the team (DECISIONS.md, 2026-11-20), and never for the owner, who sees "Receipt checked by HostFix".
  const receiptPath = await page.getByRole("link", { name: /Open the receipt/ }).filter({ visible: true }).first().getAttribute("href");
  expect(receiptPath).toMatch(/^\/files\/[0-9a-f-]{36}$/);
  expect((await page.request.get(`${BASE}${receiptPath}`)).status()).toBe(200);
  await be(page, "Sam Taylor");
  expect((await page.request.get(`${BASE}${receiptPath}`)).status()).toBe(404);
  await open(page, jobPath);
  await expect(shown(page, "Kitchen waste trap, 40 mm").first()).toBeVisible();
  await expect(shown(page, "Receipt checked by HostFix").first()).toBeVisible();
  await expect(page.locator(`a[href="${receiptPath}"]`)).toHaveCount(0);
  await be(page, "Maria (dispatcher)");
  await open(page, `/admin/jobs/${jobId}/evidence`);
  await expect(page.getByRole("heading", { name: /Evidence pack: job/ })).toBeVisible();
  await expect(shown(page, "Times and places").first()).toBeVisible();
  for (const path of ["/admin/markets", "/admin/markets/queenstown", "/admin/staff", "/admin/audit", "/admin/leads"]) {
    await page.goto(`${BASE}${path}`);
    await expect(page).toHaveURL(`${BASE}/admin/queue`);
  }
  // The Numbers tab is on everyone's bar. For a dispatcher it says why it is empty, and shows no figures.
  await open(page, "/admin/dashboard");
  await expect(shown(page, "The numbers are for admins")).toHaveCount(1);
  await expect(shown(page, "Monthly membership income")).toHaveCount(0);
  expect((await page.request.get(`${BASE}/admin/leads/export`)).status()).toBe(401);

  // Someone who is not signed in sees nothing at all.
  await signOut(page);
  for (const path of [jobPath, propertyPath, "/app", "/tradie", "/tradie/pay"]) {
    await page.goto(`${BASE}${path}`);
    await expect(page).toHaveURL(new RegExp(`^${BASE}/sign-in\\?next=`));
  }
  for (const path of ["/admin/queue", `/admin/jobs/${jobId}`, `/admin/jobs/${jobId}/evidence`, "/admin/owners"]) {
    await page.goto(`${BASE}${path}`);
    await expect(page).toHaveURL(`${BASE}/admin`);
  }
  expect((await request.get(`${BASE}${photoPath}`)).status()).toBe(404);
  expect((await request.get(`${BASE}${certificatePath}`)).status()).toBe(404);

  // A cleaner on Sam's team (DECISIONS.md, 2026-11-18) sees his two houses on her own link, and nothing else.
  await be(page, "Mele (cleaner)");
  await expect(page).toHaveURL(/\/r\/[A-Za-z0-9]{24}$/);
  const cleanerPath = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { name: "Your houses" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Lakeview Apartment/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Arthurs Point Cabin/ })).toBeVisible();
  await expect(shown(page, "Fernhill Studio")).toHaveCount(0);
  await expect(shown(page, "Kelvin Heights House")).toHaveCount(0);
  await expect(shown(page, "Jacks Point Villa")).toHaveCount(0);
  // She has no account: billing, jobs and properties are not hers to open.
  for (const path of ["/app/billing", "/app/properties", jobPath]) {
    await page.goto(`${BASE}${path}`);
    await expect(page).toHaveURL(new RegExp(`^${BASE}/sign-in\\?next=`));
  }
  // Forwarded to a phone that has not proved her number, the link opens only the code screen, even asked for a house.
  await signOut(page);
  for (const path of [cleanerPath, `${cleanerPath}?p=${propertyPath.split("/").pop()}`]) {
    await open(page, path);
    await expect(page.getByRole("button", { name: "Text me the code" })).toBeVisible();
    await expect(shown(page, "Lakeview Apartment")).toHaveCount(0);
    await expect(shown(page, "Arthurs Point Cabin")).toHaveCount(0);
  }
  // The guest QR card stays anonymous and for one property: no code, no list, the guest types any name.
  await open(page, guestPath);
  await expect(page.getByRole("heading", { name: "Something not working?" })).toBeVisible();
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Text me the code" })).toHaveCount(0);
  await expect(shown(page, "Arthurs Point Cabin")).toHaveCount(0);

  // A one-tap link only opens with its own code. A guessed or altered one opens nothing.
  const texts = await phone(page, "sam");
  const real = await texts.locator('a[href^="/j/"]').first().getAttribute("href");
  const [number, code] = real!.replace("/j/", "").split(".");
  const altered = `${code!.slice(0, -1)}${code!.endsWith("A") ? "B" : "A"}`;
  for (const path of [`/j/${number}.${altered}`, `/j/${Number(number) + 1}.${code}`, `/o/${number}.${code}`, "/j/1001.AAAAAAAAAAAA", "/r/AAAAAAAAAAAAAAAAAAAA"]) {
    await open(page, path);
    await expect(shown(page, /That link did not open|This link does not work any more/)).toHaveCount(1);
    await expect(shown(page, "Lakeview Apartment")).toHaveCount(0);
  }
});

test("an admin changes a price and owners see it straight away; jobs already logged keep theirs", async ({ page }) => {
  await be(page, "Admin (you)");
  await open(page, "/admin/markets/queenstown");
  const row = page.locator("details", { hasText: "Dripping tap or tap washer" }).first();
  await row.locator("summary").click();
  await row.getByLabel("Owner pays (NZD)").fill("255");
  await row.getByLabel("Tradie gets (NZD)").fill("216");
  await row.getByRole("button", { name: "Save job" }).click();
  await expect(row.locator('[role="status"]')).toContainText("Saved. The new price applies to jobs logged from now on.");

  await be(page, "Sam Taylor");
  await open(page, "/app/jobs/new");
  await page.getByRole("link", { name: /Arthurs Point Cabin/ }).click();
  await ready(page);
  await page.getByRole("button", { name: /Plumbing/ }).click();
  await expect(page.getByRole("radio", { name: /Dripping tap or tap washer/ })).toContainText("NZ$255");

  // The same job, finished in the first test at the old menu price, is unchanged.
  await open(page, "/app/jobs");
  await page.getByRole("link", { name: /Dripping tap or tap washer/ }).click();
  await ready(page);
  await expect(shown(page, "NZ$235").first().first()).toBeVisible();
  await expect(shown(page, "NZ$255")).toHaveCount(0);
});

test("a new owner joins free, adds a card and gets their QR card", async ({ page }) => {
  // Saving the market's settings also refreshes the public pages, which were built before the market opened.
  await be(page, "Admin (you)");
  await open(page, "/admin/markets/queenstown");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(shown(page, /Saved\. New prices apply to jobs logged from now on\./).first()).toBeVisible();
  await signOut(page);

  await open(page, "/sign-up");
  await page.getByLabel("Your name").fill("Nina New");
  await page.getByLabel("Email").fill("nina.new@example.com");
  await page.getByLabel("Mobile number").fill("021 555 0101");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/sign-in\/code/);
  await ready(page);
  const code = (await page.locator("[data-demo-code]").innerText()).trim();
  expect(code).toMatch(/^\d{6}$/);

  // A wrong code is refused.
  await page.getByLabel("Six-digit code").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page.locator('form [role="alert"]').first()).toContainText("That code is not right.");
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Create my account" }).click();
  await page.waitForURL(/app\/properties\/new/);
  await ready(page);

  await page.getByLabel("What do you call this place?").fill("Gorge Road Flat");
  await page.getByLabel("Street address").fill("120 Gorge Road");
  await page.getByLabel("Suburb or town").fill("Queenstown");
  await page.getByLabel("How does a tradie get in?").fill("Lockbox by the meter box, code 1357.");
  // There is one membership (DECISIONS.md), already chosen.
  // Everything is free (DECISIONS.md, 2026-11-30, fifth entry): no membership to choose, no retainer, no surcharge mentioned.
  await expect(shown(page, "Choose a membership")).toHaveCount(0);
  await expect(shown(page, /Portfolio|retainer|a month|NZ\$50|within 4 hours/)).toHaveCount(0);
  await expect(shown(page, "Free to join. No joining fee and no monthly fee. You only pay the fixed price of a job when it is done.").first()).toBeVisible();
  await expect(page.getByRole("radio", { name: /Priority/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.waitForURL(/added=1/);
  await ready(page);

  // The map pin (DECISIONS.md, 2026-11-19). No address lookup in the tests, so she places it from her phone at the house.
  await expect(shown(page, "Check where the house is").first()).toBeVisible();
  await page.getByRole("button", { name: "Yes, the pin is on the house" }).click();
  await expect(page.locator('[role="alert"]').filter({ visible: true }).first()).toContainText("Put the pin on the house first");
  await page.context().grantPermissions(["geolocation"], { origin: BASE });
  await page.context().setGeolocation({ latitude: -45.0272, longitude: 168.6489 });
  await page.getByRole("button", { name: "I'm at the property now" }).click();
  await expect(shown(page, "Pin moved. Save it below.").first()).toBeVisible();
  await page.getByRole("button", { name: "Yes, the pin is on the house" }).click();
  await page.waitForURL(/pinned=1/);
  await ready(page);
  await expect(shown(page, "Pin saved").first()).toBeVisible();
  await expect(shown(page, "Check where the house is")).toHaveCount(0);

  // Not covered yet: jobs cannot be logged.
  await open(page, "/app/jobs/new");
  await expect(shown(page, "Add a card to cover your property first").first()).toBeVisible();
  await page.getByRole("link", { name: "Finish setting up" }).click();
  await ready(page);

  // Free to join (DECISIONS.md, 2026-11-17): the only step is a card, and nothing is charged.
  await expect(shown(page, /Free to join\. You add a card on the next page and nothing is charged today\./).first()).toBeVisible();
  await page.getByRole("button", { name: "Add a card" }).click();
  await page.waitForURL(/demo\/checkout/);
  await ready(page);
  await expect(page.getByRole("heading", { name: "Add a card" })).toBeVisible();
  await expect(shown(page, "NZ$0").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Pay/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Save card" }).click();
  await page.waitForURL(/member=1/);
  await ready(page);
  await expect(shown(page, "You are covered").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Print the QR card" })).toBeVisible();
  await expect(shown(page, "Essential: Free to join").first()).toBeVisible();
  await expect(shown(page, "The fixed price of each job, when it is done").first()).toBeVisible();

  // The card is on file for jobs, and no membership payment was taken.
  await open(page, "/app/billing");
  await expect(shown(page, "Visa").first().first()).toBeVisible();
  await expect(shown(page, "Monthly membership")).toHaveCount(0);
});

test("an owner taps the link in the sign-in email and lands back where they were, in another browser", async ({ page, browser }) => {
  // Jo's problem (DECISIONS.md, 2026-12-04): the email app opens links in its own browser, which never saw the
  // sign-in page. The link must work there on its own and take her to the page she was trying to reach.
  await open(page, "/app/billing");
  await page.waitForURL(/sign-in\?next=/);
  await ready(page);
  await page.getByLabel(/Email or mobile/).fill("sam@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/sign-in\/code/);
  await ready(page);
  await expect(shown(page, "Check your email").first()).toBeVisible();
  const link = await page.locator("[data-demo-link]").getAttribute("href");
  expect(link).toMatch(/^\/s\/[A-Za-z0-9]{24}$/);

  const emailApp = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE });
  const inEmail = await emailApp.newPage();
  await inEmail.goto(`${BASE}${link}`);
  await ready(inEmail);
  // Opening the link signs nobody in: virus checkers open links too.
  await expect(shown(inEmail, "Sign in to HostFix").first()).toBeVisible();
  await expect(shown(inEmail, "We will take you back to the page you were on.").first()).toBeVisible();
  await inEmail.getByRole("button", { name: "Sign me in" }).click();
  await inEmail.waitForURL(/\/app\/billing/);
  await ready(inEmail);

  // Used once, it is gone, and so is the code that came with it.
  await inEmail.goto(`${BASE}${link}`);
  await ready(inEmail);
  await expect(shown(inEmail, "That link did not work").first()).toBeVisible();
  await emailApp.close();
  await page.getByLabel("Six-digit code").fill((await page.locator("[data-demo-code]").innerText()).trim());
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator('form [role="alert"]').first()).toContainText("That code has run out.");
});

test("a tradie signs in with their mobile, adds bank details and their insurance", async ({ page }) => {
  await open(page, "/sign-in?next=/tradie/profile");
  await page.getByLabel(/Email or mobile/).fill("021 123 4506");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/sign-in\/code/);
  await ready(page);
  const code = (await page.locator("[data-demo-code]").innerText()).trim();
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/tradie\/profile/);
  await ready(page);
  // Kiri has her own account but is not approved yet: her profile is all she can use.
  await expect(shown(page, "Waiting for approval: we'll text you").first()).toBeVisible();

  await expect(page.getByText("Needed", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Add bank details" }).click();
  await page.waitForURL(/demo\/payout-setup/);
  await ready(page);
  await page.getByRole("button", { name: /Done: my bank details are in/ }).click();
  await page.waitForURL(/payouts=done/);
  await ready(page);
  await expect(shown(page, "Bank details set up. You can be paid.").first()).toBeVisible();

  // Public liability insurance, with the certificate uploaded: no offers without it (DECISIONS.md, 2026-11-17).
  const insurance = page.locator("form").filter({ has: page.getByLabel("Policy number") });
  await expect(insurance.getByText(/insurer, policy number, expiry date, and the certificate from your insurer uploaded/)).toBeVisible();
  await expect(insurance.getByText("No certificate uploaded yet.")).toBeVisible();
  await insurance.getByLabel("Insurer").fill("Southern Cover Ltd");
  await insurance.getByLabel("Policy number").fill("PL-445566");
  await insurance.getByLabel("Expiry date").fill("2027-06-30");
  await insurance.getByLabel(/\(LBP\) number/).fill("BP112233");
  await insurance.getByLabel("Upload your certificate").setInputFiles({ ...PHOTO, name: "certificate.png" });
  await insurance.getByRole("button", { name: "Save", exact: true }).click();
  await expect(shown(page, "Saved, with your certificate.").first()).toBeVisible();
  await expect(insurance.getByLabel("Policy number")).toHaveValue("PL-445566");
  await expect(insurance.getByLabel(/\(LBP\) number/)).toHaveValue("BP112233");
  const certificate = insurance.getByRole("link", { name: "Current certificate" });
  await expect(certificate).toBeVisible();
  expect((await page.request.get(`${BASE}${await certificate.getAttribute("href")}`)).status()).toBe(200);

  // Still waiting for a person on the team to approve them: no offers, no jobs, no pay. Every other page brings them back here.
  for (const path of ["/tradie", "/tradie/jobs", "/tradie/pay"]) {
    await page.goto(`${BASE}${path}`);
    await page.waitForURL(`${BASE}/tradie/profile`);
    await ready(page);
    await expect(shown(page, "Waiting for approval: we'll text you").first()).toBeVisible();
    await expect(shown(page, "No offers right now")).toHaveCount(0);
  }

  // The admin sees the certificate and the LBP number on her page, and can approve her now.
  await be(page, "Admin (you)");
  await open(page, "/admin/tradies?market=queenstown");
  await page.getByRole("link", { name: /Kiri Electrical/ }).filter({ visible: true }).first().click();
  await page.waitForURL(/\/admin\/tradies\/[0-9a-f-]{36}/);
  await ready(page);
  await expect(shown(page, "BP112233").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Search the LBP register" })).toHaveAttribute("href", "https://kete-lbp.mbie.govt.nz/advanced-building-practitioner-search/");
  const onFile = page.getByRole("link", { name: "Current certificate" }).filter({ visible: true });
  expect((await page.request.get(`${BASE}${await onFile.getAttribute("href")}`)).status()).toBe(200);
  await expect(shown(page, /certificate is not uploaded/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
});

test("an owner adds a cleaner by name and mobile; she proves her phone once and her report is signed with her name", async ({ page }) => {
  // Tane has one house: the team page asks for nothing about groups.
  await be(page, "Tane Rangi");
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Your team/ }).click();
  await page.waitForURL(/\/app\/team$/);
  await ready(page);
  await expect(shown(page, "Groups")).toHaveCount(0);
  await page.getByLabel("Their name").fill("Kiri");
  await page.getByLabel("Their mobile").fill("021 555 0202");
  await expect(page.getByRole("checkbox", { name: /Kelvin Heights House/ })).toBeChecked();
  await page.getByRole("radio", { name: /Ask me first/ }).check();
  await page.getByRole("button", { name: "Add and text them their link" }).click();
  await page.waitForURL(/\/app\/team\/[0-9a-f-]{36}\?added=1$/);
  await ready(page);
  await expect(shown(page, "We have texted Kiri their link.", ).first()).toBeVisible();
  const link = (await page.locator("[data-team-link]").filter({ visible: true }).innerText()).trim();
  const linkPath = new URL(link).pathname;

  // The property page now sends the owner to the team, not to the old per-property link.
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Kelvin Heights House/ }).click();
  await ready(page);
  await expect(shown(page, "Kiri reports from their link.").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Your team" }).filter({ visible: true })).toBeVisible();
  await expect(shown(page, "Or share this property's link")).toHaveCount(0);

  // Kiri opens the link on her phone: one code, once.
  await signOut(page);
  await open(page, linkPath);
  await page.getByRole("button", { name: "Text me the code" }).click();
  await page.waitForURL(/\?code=1$/);
  await ready(page);
  const code = (await page.locator("[data-demo-code]").innerText()).trim();
  await page.getByLabel("Six-digit code").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Open my houses" }).click();
  await expect(page.locator('form [role="alert"]').first()).toContainText("That code is not right.");
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Open my houses" }).click();
  await page.waitForURL((url) => url.pathname === linkPath && !url.search);
  await ready(page);
  // One house, so the report form opens straight away, signed with her name and asking the owner first.
  await expect(page.getByRole("heading", { name: "Report a problem" })).toBeVisible();
  await expect(shown(page, "Kelvin Heights House").first()).toBeVisible();
  await expect(shown(page, /Sent as/).first()).toContainText("Kiri");
  await expect(page.getByLabel("Your name")).toHaveCount(0);
  await page.getByRole("button", { name: /Plumbing/ }).click();
  await page.getByRole("radio", { name: "Toilet seat or cistern parts" }).click();
  await page.getByRole("radio", { name: "Not sure", exact: true }).click();
  await page.getByRole("button", { name: "Send to the owner" }).click();
  await page.waitForURL(/\/sent\?w=owner/);
  await ready(page);
  await expect(shown(page, "The owner has been told and will say whether to send a tradie.").first()).toBeVisible();

  // The next time, the same phone goes straight in.
  await open(page, linkPath);
  await expect(page.getByRole("heading", { name: "Report a problem" })).toBeVisible();

  // Tane is asked first, and the job says who reported it.
  await be(page, "Tane Rangi");
  const waiting = page.getByRole("link", { name: /Toilet seat or cistern parts/ });
  await expect(waiting).toContainText("Waiting for your go-ahead");
  await waiting.click();
  await ready(page);
  await expect(shown(page, "Kiri reported this from their team link").first()).toBeVisible();
  const texts = await phone(page, "tane");
  await expect(texts.filter({ hasText: "Kiri reported" })).toHaveCount(1);
});

test("a manager prints every QR card at once and pastes a spreadsheet of properties", async ({ page }) => {
  await be(page, "Hana Moore (manager)");
  await open(page, "/app/properties");
  await page.getByRole("link", { name: /Print every QR card/ }).click();
  await page.waitForURL(/\/app\/properties\/cards$/);
  await ready(page);
  await expect(page.locator(".qr-card").filter({ visible: true })).toHaveCount(10);
  await expect(page.getByRole("button", { name: "Print all the cards" })).toBeVisible();

  // With ten properties, groups are offered on the team page.
  await open(page, "/app/team");
  await expect(shown(page, "Groups").first()).toBeVisible();

  await open(page, "/app/properties/new");
  await page.getByRole("link", { name: "Add many at once" }).click();
  await page.waitForURL(/\/app\/properties\/import/);
  await ready(page);
  await page.getByLabel("Paste your properties").fill(
    ["Name\tAddress\tSuburb\tPostcode\tAccess", "Kawarau Flat\t3 Kawarau Road\tFrankton\t9300\tKey safe 1122", "Shotover Loft, 8 Shotover Street, Queenstown, 9300, Ring the office", "No street,,Frankton"].join("\n"),
  );
  const preview = page.getByRole("table", { name: "What will be saved" });
  await expect(preview.getByText("Ready")).toHaveCount(2);
  await expect(preview.getByText("No street address.")).toBeVisible();
  await page.getByRole("button", { name: "Save 2 properties" }).click();
  await page.waitForURL(/\/app\/properties\?imported=2$/);
  await ready(page);
  await expect(shown(page, "2 properties added").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Kawarau Flat/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Shotover Loft/ })).toBeVisible();
  // Every property without a checked pin is asked about: her ten from before, and these two.
  await expect(shown(page, "Check where 12 houses are on the map").first()).toBeVisible();
});

test("an admin signed in with their own email can send a test alert and stays signed in", async ({ page }) => {
  await be(page, "Admin (you)");
  await open(page, "/admin/leads");
  await page.getByRole("button", { name: "Send me a test alert" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Text:" })).toBeVisible();
  await expect(page).toHaveURL(`${BASE}/admin/leads`);
});
