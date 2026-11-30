"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/current";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getFileStore } from "@/lib/files/store";
import { text, type FormState } from "@/lib/forms";
import { listMarkets } from "@/lib/markets/store";
import { fetchWebsiteSignups, importSignup, planSignup, websiteSyncSecret } from "@/lib/tradies/website";

/**
 * BRINGING A TRADIE WHO SIGNED UP ON THE WEBSITE INTO THE APP (src/lib/tradies/website.ts).
 * The form only carries which sign-up was pressed. Their details are read from the website again here, so nothing
 * typed into a page can become a tradie.
 */
export async function bringInWebsiteSignup(_previous: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const signupId = text(formData, "signupId");
  const list = await fetchWebsiteSignups(websiteSyncSecret(env));
  if (!list.ok) return { message: list.reason };
  const signup = list.signups.find((candidate) => candidate.id === signupId);
  if (!signup) return { message: "That sign-up is no longer on the website's list. Refresh the page and try again." };
  const db = await getDb();
  const result = await importSignup(db, getFileStore(), signup, await listMarkets(db), staff.actor);
  if (!result.ok) return { message: result.reason };
  revalidatePath("/admin/tradies");
  const notes = result.notes.length > 0 ? `&notes=${encodeURIComponent(result.notes.join(" "))}` : "";
  redirect(`/admin/tradies/${result.tradieId}?fromWebsite=1${notes}`);
}

/** Every waiting sign-up at once. One that cannot come across is named and skipped; the rest still do. */
export async function bringInAllWebsiteSignups(_previous: FormState, _formData: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const list = await fetchWebsiteSignups(websiteSyncSecret(env));
  if (!list.ok) return { message: list.reason };
  const db = await getDb();
  const markets = await listMarkets(db);
  let brought = 0;
  const problems: string[] = [];
  const slugs = markets.map((market) => market.slug);
  for (const signup of list.signups) {
    // A tradie in a town the app has not opened stays on the website's list: not a problem to report.
    if (planSignup(signup, slugs).market === null) continue;
    const result = await importSignup(db, getFileStore(), signup, markets, staff.actor);
    if (!result.ok) problems.push(result.reason);
    else if (!result.already) {
      brought += 1;
      if (result.notes.length > 0) problems.push(`${signup.fullName}: ${result.notes.join(" ")}`);
    }
  }
  revalidatePath("/admin/tradies");
  const done = `${brought} ${brought === 1 ? "tradie" : "tradies"} brought in. They are waiting for approval below: check each one's insurance, licence and record check.`;
  return problems.length > 0 ? { done, message: problems.join(" ") } : { done };
}
