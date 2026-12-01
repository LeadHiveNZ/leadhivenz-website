import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@config/brand";
import { InstallSteps } from "@/components/ui/InstallSteps";

export const metadata: Metadata = {
  title: "Get the app",
  description: `Put ${brand.name} on your phone's home screen. It opens like any other app, and there is no app store involved.`,
};

/** The website's tradie sign-up form: the agreement and the insurance certificate (a separate system). */
const TRADIE_JOIN = "https://hostfix.co.nz/tradies/join";

/**
 * ONE LINK FOR "HOW DO I GET THE APP?" (DECISIONS.md, 2026-12-01, fourth entry). Sign up first, then put it on the
 * home screen: the steps below change with the phone and the browser (src/lib/install.ts).
 */
export default function GetTheAppPage() {
  const button = "block w-full rounded-full px-6 py-3.5 text-center text-base font-bold";
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:py-16">
      <h1 className="display text-4xl text-ink">Get the {brand.name} app</h1>
      <p className="mt-2 text-muted">Two steps: make your account, then put {brand.name} on your home screen. It&rsquo;s free, and there is no app store involved.</p>

      <h2 className="mt-8 text-lg font-bold text-ink">1. Make your account</h2>
      <div className="mt-3 space-y-3">
        <Link href="/sign-up" className={`${button} bg-brand text-white`}>
          I own or manage a holiday home
        </Link>
        <a href={TRADIE_JOIN} className={`${button} border-2 border-brand text-brand`}>
          I&rsquo;m a tradie
        </a>
        <p className="text-center text-muted">
          Already have an account?{" "}
          <Link href="/sign-in" className="font-semibold text-brand underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </div>

      <h2 className="mt-9 text-lg font-bold text-ink">2. Put it on your home screen</h2>
      <div className="mt-3">
        <InstallSteps />
      </div>
      <p className="mt-4 text-sm text-muted">Once it is on your home screen, {brand.name} opens like any other app and can send you notifications.</p>
    </main>
  );
}
