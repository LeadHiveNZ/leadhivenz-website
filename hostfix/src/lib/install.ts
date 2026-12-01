/**
 * GETTING HOSTFIX ONTO A PHONE (DECISIONS.md, 2026-12-01, fourth entry).
 *
 * HostFix is not in the App Store or Google Play. It is a web app: once it is on the home screen it opens like any
 * other app, with its own icon (src/app/manifest.ts). How it gets there depends on the phone and on the browser,
 * and a link opened inside Facebook, Messenger or Instagram opens in THEIR browser, which cannot add anything to a
 * home screen. /get shows the right steps for each.
 */
export type InstallPlatform =
  /** Opened inside another app (Facebook, Messenger, Instagram, TikTok, LinkedIn): it must be opened in a real browser first. */
  | "in_app"
  /** iPhone or iPad in Safari: Share, then Add to Home Screen. */
  | "iphone"
  /** iPhone or iPad in another browser (Chrome, Firefox): the Share button is there too, in a different place. */
  | "iphone_other"
  /** Android: the browser offers Install. */
  | "android"
  /** A computer: open the page on your phone. */
  | "desktop";

/** Which steps to show, from the browser's own description of itself. */
export function installPlatform(userAgent: string): InstallPlatform {
  const ua = userAgent ?? "";
  const iphone = /iPhone|iPad|iPod/i.test(ua);
  const android = /Android/i.test(ua);
  if (/FBAN|FBAV|FB_IAB|Instagram|Messenger|LinkedInApp|musical_ly|TikTok|Snapchat|Line\//i.test(ua)) return "in_app";
  if (iphone) return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua) ? "iphone_other" : "iphone";
  if (android) return "android";
  return "desktop";
}
