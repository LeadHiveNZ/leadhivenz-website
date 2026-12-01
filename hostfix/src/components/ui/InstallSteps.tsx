"use client";

import { useEffect, useState } from "react";
import { installPlatform, type InstallPlatform } from "@/lib/install";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/**
 * The steps to put HostFix on this phone's home screen (src/lib/install.ts). On Android the browser can do it from
 * one button; everywhere else the person does it from the browser's own menu, so the words say exactly where to tap.
 */
export function InstallSteps() {
  const [platform, setPlatform] = useState<InstallPlatform | null>(null);
  const [installed, setInstalled] = useState(false);
  const [offer, setOffer] = useState<InstallEvent | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Read the browser once the page is on the phone (the server cannot know which phone it is).
    (async () => {
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (cancelled) return;
      setPlatform(installPlatform(navigator.userAgent));
      setInstalled(Boolean(standalone));
    })();
    const onOffer = (event: Event) => {
      event.preventDefault();
      setOffer(event as InstallEvent);
    };
    const onDone = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onDone);
    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onDone);
    };
  }, []);

  if (platform === null) return <p className="text-muted">One moment...</p>;

  const box = "rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7";
  const step = "flex gap-3";
  const num = "flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand text-sm font-bold text-white";

  if (installed) {
    return (
      <div className={box}>
        <p className="font-bold text-ink">HostFix is on your home screen.</p>
        <p className="mt-1 text-muted">Open it from there, like any other app.</p>
      </div>
    );
  }

  if (platform === "in_app") {
    return (
      <div className={`${box} border-alert/40`}>
        <p className="font-bold text-ink">First, open this page in your phone&rsquo;s browser</p>
        <p className="mt-1 text-muted">You are looking at this inside another app (Facebook, Messenger or Instagram), which cannot add HostFix to your home screen.</p>
        <ol className="mt-4 space-y-3">
          <li className={step}>
            <span className={num}>1</span>
            <span>
              Tap the <strong>three dots</strong> (&middot;&middot;&middot;) at the top or bottom of this screen.
            </span>
          </li>
          <li className={step}>
            <span className={num}>2</span>
            <span>
              Tap <strong>&ldquo;Open in browser&rdquo;</strong> (it may say &ldquo;Open in Safari&rdquo; or &ldquo;Open in Chrome&rdquo;).
            </span>
          </li>
          <li className={step}>
            <span className={num}>3</span>
            <span>This page opens again there, with the next steps.</span>
          </li>
        </ol>
      </div>
    );
  }

  if (platform === "android") {
    return (
      <div className={box}>
        {offer ? (
          <>
            <button
              type="button"
              className="w-full rounded-full bg-brand px-6 py-3.5 text-base font-bold text-white"
              onClick={async () => {
                await offer.prompt();
                const choice = await offer.userChoice;
                if (choice.outcome === "accepted") setInstalled(true);
                setOffer(null);
              }}
            >
              Install HostFix
            </button>
            <p className="mt-3 text-sm text-muted">It takes a few seconds and uses almost no space. There is no app store involved.</p>
          </>
        ) : (
          <ol className="space-y-3">
            <li className={step}>
              <span className={num}>1</span>
              <span>
                Tap the <strong>three dots</strong> (&#8942;) at the top right of your browser.
              </span>
            </li>
            <li className={step}>
              <span className={num}>2</span>
              <span>
                Tap <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong>.
              </span>
            </li>
            <li className={step}>
              <span className={num}>3</span>
              <span>HostFix appears on your home screen. Open it from there.</span>
            </li>
          </ol>
        )}
      </div>
    );
  }

  if (platform === "iphone" || platform === "iphone_other") {
    return (
      <div className={box}>
        <ol className="space-y-3">
          <li className={step}>
            <span className={num}>1</span>
            <span>
              Tap the <strong>Share button</strong> (the square with an arrow pointing up){platform === "iphone" ? " at the bottom of Safari" : " at the top of your browser"}.
            </span>
          </li>
          <li className={step}>
            <span className={num}>2</span>
            <span>
              Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>, then <strong>Add</strong>.
            </span>
          </li>
          <li className={step}>
            <span className={num}>3</span>
            <span>HostFix appears on your home screen. Open it from there.</span>
          </li>
        </ol>
      </div>
    );
  }

  return (
    <div className={box}>
      <p className="font-bold text-ink">Open this page on your phone</p>
      <p className="mt-1 text-muted">
        HostFix goes on your phone&rsquo;s home screen. On your phone, go to <strong className="text-ink">app.hostfix.co.nz/get</strong> and follow the steps there. You can also
        use HostFix right here in this browser.
      </p>
    </div>
  );
}
