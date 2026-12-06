import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { finishSignInByLink } from "@/app/actions/auth";
import { ActionForm } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Notice } from "@/components/ui/Bits";
import { Loading } from "@/components/ui/Loading";
import { PlainShell } from "@/components/ui/PlainShell";
import { peekLink } from "@/lib/auth/codes";
import { getDb } from "@/lib/db";
import { appSecret } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

type Params = Promise<{ token: string }>;

/**
 * THE TAP-TO-SIGN-IN LINK in a sign-in email (DECISIONS.md, 2026-12-04).
 *
 * Opening this page changes nothing. Some email services (Outlook's Safe Links,
 * work virus checkers) open every link in an email before the person does; if
 * opening it signed in, that check would use the one-time link up and the
 * person would get "link used". So the page shows one big button, and the
 * button signs in and lands them where they were going.
 */
export default function SignInLinkPage({ params }: { params: Params }) {
  return (
    <PlainShell>
      <Suspense fallback={<Loading />}>
        <SignInLink params={params} />
      </Suspense>
    </PlainShell>
  );
}

function masked(value: string): string {
  const [name = "", domain = ""] = value.split("@");
  return `${name.slice(0, 2)}${"*".repeat(Math.max(2, name.length - 2))}@${domain}`;
}

async function SignInLink({ params }: { params: Params }) {
  const { token } = await params;
  await connection();
  const secret = appSecret();
  const result = secret ? await peekLink(await getDb(), secret, token) : ({ ok: false, reason: "unknown" } as const);

  if (!result.ok) {
    const why =
      result.reason === "used"
        ? "This link has already been used, or a newer one was sent. If you asked for more than one, use the newest email."
        : result.reason === "expired"
          ? "Sign-in links work for 10 minutes, and this one has run out."
          : "This link does not work. It may have been cut short when it was copied.";
    return (
      <div className="space-y-5">
        <h1 className="display text-4xl text-ink">That link did not work</h1>
        <Notice tone="warn" title="Ask for a new one">
          {why} Sign in again and we will email you a fresh link.
        </Notice>
        <Link href="/sign-in" className="inline-block font-semibold text-brand underline underline-offset-2">
          Sign in again
        </Link>
      </div>
    );
  }

  const newOwner = result.link.purpose === "owner_sign_up";
  return (
    <div className="space-y-5">
      <h1 className="display text-4xl text-ink">{newOwner ? "Finish joining HostFix" : "Sign in to HostFix"}</h1>
      <p className="text-lg text-muted">
        {newOwner ? "Tap the button to make your account" : "Tap the button to sign in"} as <strong className="text-ink">{masked(result.identifier.value)}</strong>.
        {result.link.next ? " We will take you back to the page you were on." : ""}
      </p>
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <ActionForm action={finishSignInByLink}>
          <input type="hidden" name="token" value={token} />
          <SubmitButton pendingLabel={newOwner ? "Making your account..." : "Signing you in..."} className="w-full">
            {newOwner ? "Create my account" : "Sign me in"}
          </SubmitButton>
        </ActionForm>
      </div>
      <p className="text-sm text-muted">Not you? Close this page. Nothing happens unless the button is pressed.</p>
    </div>
  );
}
