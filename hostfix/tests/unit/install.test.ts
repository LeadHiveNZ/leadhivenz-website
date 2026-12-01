import { describe, expect, it } from "vitest";
import { installPlatform } from "@/lib/install";

/** Which "put it on your home screen" steps a phone is shown on /get (src/lib/install.ts). */
describe("getting HostFix onto a phone", () => {
  const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
  const CHROME_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1";
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  // A real one from a tradie's sign-up on 30 Nov 2026: the Facebook app's own browser on an iPhone.
  const FACEBOOK_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/24B156 [FBAN/FBIOS;FBAV/588.0.0.20.106;FBDV/iPhone18,2]";
  const FACEBOOK_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S921B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.0;]";
  const INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.30.80";
  const LAPTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  it("shows each phone its own steps", () => {
    expect(installPlatform(SAFARI)).toBe("iphone");
    expect(installPlatform(CHROME_IOS)).toBe("iphone_other");
    expect(installPlatform(ANDROID)).toBe("android");
    expect(installPlatform(LAPTOP)).toBe("desktop");
  });

  it("tells someone inside Facebook, Messenger or Instagram to open their real browser first, on either kind of phone", () => {
    for (const ua of [FACEBOOK_IOS, FACEBOOK_ANDROID, INSTAGRAM]) expect(installPlatform(ua)).toBe("in_app");
  });

  it("never throws on a browser that says nothing about itself", () => {
    expect(installPlatform("")).toBe("desktop");
  });
});
