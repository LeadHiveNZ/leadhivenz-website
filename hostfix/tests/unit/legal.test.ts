import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { launchMarket } from "@config/markets";
import TermsPage from "@/app/(site)/legal/terms/page";
import { JOB_LIMIT_CENTS } from "@/lib/jobs/pricing";
import TradieAgreementPage from "@/app/(site)/legal/tradie-agreement/page";
import PrivacyPage from "@/app/(site)/legal/privacy/page";
import { FEE_NOTICE_DAYS } from "@/lib/markets/admin";
import { TRADIE_AGREEMENT_VERSION } from "@/lib/tradies/service";
import { HOURLY_LIMIT_CENTS } from "@/lib/jobs/rates";
import { FAR_METRES } from "@/lib/jobs/arrival";
import { FLAG_DAYS, FLAG_REVIEW, TRUSTED_FINISHED_JOBS } from "@/lib/tradies/reliability";
import { OLD_RECEIPT_DAYS, PART_PRICE_FLAG_MULTIPLE, RECEIPT_TO_FOLLOW_DAYS } from "@/lib/jobs/parts";
import { ABOVE_TIER_FEE_BPS, DEPOSIT_ABOVE_CENTS, DEPOSIT_BPS, OWN_CLIENT_FEE_BPS, PART_FEE_BPS, PAYOUT_GUARANTEE_CENTS, TIER_THRESHOLD_CENTS } from "@/lib/jobs/pricing";
import { PATTERN_DAYS, PATTERN_PAIR_JOBS, PATTERN_TRADIE_CANCELS } from "@/lib/ops/patterns";
import { testDb } from "./db";

/**
 * THE LEGAL PAGES SAY ONLY WHAT THE APP DOES (AGENTS.md). The hours in the
 * terms (nobody has taken it, the owner's answer to a later time) are read from
 * the launch market's settings, and the tradie agreement's limits from the
 * code's own constants. These tests fail if the page, the settings and the
 * database's defaults ever say different things.
 */

const t = testDb();

const text = (page: () => React.ReactElement) =>
  renderToStaticMarkup(createElement(page))
    .replace(/<[^>]+>/g, " ")
    .replace(/&rsquo;|&#x27;|&#39;|\u2019/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

describe("the owner terms", () => {
  it("say HostFix is the middleman: the job is a contract between the owner and the tradie (DECISIONS.md, 2026-12-01, second entry)", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("We are not the tradie and we do not do the work.");
    expect(terms).toContain("Each job is a separate contract between you and the tradie who accepts it");
    expect(terms).toContain("HostFix is not a party to the job contract.");
    expect(terms).toContain("When you pay HostFix for a job, you have paid the tradie");
    // The sentence that said the opposite is gone.
    expect(terms).not.toContain("We are the business you deal with");
  });

  it("limit HostFix's own liability without touching rights the law does not let anyone limit", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("the most HostFix is liable for in connection with any one job is the total price of that job");
    expect(terms).toContain("Nothing in these terms limits your rights under the Consumer Guarantees Act or the Fair Trading Act where those rights cannot be limited");
  });

  it("say a problem can be raised at any time, that our answer is a first answer, and that 30 days is the least", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("You can do this at any time.");
    expect(terms).toContain("It is a first answer, not a final one");
    expect(terms).toContain("It does not replace your rights under the Consumer Guarantees Act");
  });

  it("say the building-work rules with the app's own numbers: one payment or two over NZ$1,000, and no job of NZ$30,000 or more", () => {
    expect(JOB_LIMIT_CENTS[launchMarket.country]).toBe(3_000_000);
    const terms = text(TermsPage);
    expect(terms).toContain("where work takes a job over NZ$1,000, in two payments (50% when you approve the work and the rest when the tradie marks the job done)");
    expect(terms).toContain("including the right to refer a dispute to adjudication");
    expect(terms).toContain("the tradie gives you the warranties the Building Act 2004 puts into every contract for residential building work");
    expect(terms).toContain("may come to NZ$30,000 or more including GST");
    expect(terms).toContain("The app does not let a quote or parts take a job that far.");
  });

  it("say the same 3 hours and 2 hours as the market, written out by hand here", () => {
    // DECISIONS.md, 2026-11-18: 3 hours to the "nobody has taken it" text, 2 hours for the owner to answer a later time.
    expect(launchMarket.unacceptedAlertHours).toBe(3);
    expect(launchMarket.counterOfferHours).toBe(2);
    const terms = text(TermsPage);
    expect(terms).toContain("Nobody has taken it after 3 hours.");
    expect(terms).toContain("If you have not answered within 2 hours we send it on.");
    expect(terms).toContain("we do not text you about it between 9pm and 7am: the text waits until 7am");
    expect(terms).toContain("they choose a 2-hour window");
    expect(terms).toContain("up to 7 days ahead");
  });

  it("say the checks on every job with the market's own numbers: 300 m, 10 minutes, 48 hours, 10 jobs, 90 days (DECISIONS.md, 2026-11-19)", () => {
    expect(launchMarket.minMinutesOnSite).toBe(10);
    expect(launchMarket.ownerConfirmHours).toBe(48);
    expect(FAR_METRES).toBe(300);
    expect(TRUSTED_FINISHED_JOBS).toBe(10);
    expect(FLAG_DAYS).toBe(90);
    const terms = text(TermsPage);
    expect(terms).toContain("is more than 300 m away, or the job is finished less than 10 minutes after the tradie arrived");
    expect(terms).toContain("the tradie's payment may be held while we ask you to look at the before and after photos");
    expect(terms).toContain("If you have not answered within 48 hours, a tradie with 10 or more finished jobs and no other flagged job in the last 90 days is paid");
    expect(terms).toContain("Your card is charged as normal");
  });

  it("match the database's own defaults for a new market", async () => {
    const rows = await t.db.query<{ column_name: string; column_default: string }>(
      `select column_name, column_default from information_schema.columns
        where table_schema = 'public' and table_name = 'markets'
          and column_name in ('unaccepted_alert_hours', 'counter_offer_hours', 'min_minutes_on_site', 'owner_confirm_hours')`,
    );
    const defaults = Object.fromEntries(rows.map((row) => [row.column_name, Number(String(row.column_default).replace(/[^0-9]/g, ""))]));
    expect(defaults).toEqual({
      unaccepted_alert_hours: launchMarket.unacceptedAlertHours, counter_offer_hours: launchMarket.counterOfferHours,
      min_minutes_on_site: launchMarket.minMinutesOnSite, owner_confirm_hours: launchMarket.ownerConfirmHours,
    });
  });
});

describe("parts (DECISIONS.md, 2026-11-23)", () => {
  it("the owner terms say the parts rule in the agreed words, with the market's NZ$20 and NZ$150, and never 'at cost' or 'retail'", () => {
    expect(launchMarket.partsIncludedCents).toBe(2000);
    expect(launchMarket.partsApprovalCents).toBe(15000);
    const terms = text(TermsPage);
    expect(terms).toContain("Small parts up to NZ$20 are in the price. Other parts are charged at the tradie's price, including GST, and above NZ$150 of parts on a job you say yes first.");
    expect(terms).toContain("Up to NZ$150 of parts on a job");
    expect(terms).toContain("Our team can ask the tradie for the receipt for any part, and checks it.");
    expect(terms).toContain("If you supply a part yourself there is no parts charge, but a fault in a part you supplied is not covered by the tradie's 30-day callback.");
    expect(terms).toContain("parts already bought for it that cannot be returned are charged at what they cost, with nothing added");
    expect(terms).not.toMatch(/retail|charged at cost|plus 20%/i);
  });

  it("the tradie agreement says what the tradie gets: their own price less 3%, no receipt unless asked, the 7 days, and the 1.5 times look", () => {
    expect(PART_FEE_BPS).toBe(300);
    expect(RECEIPT_TO_FOLLOW_DAYS).toBe(7);
    expect(OLD_RECEIPT_DAYS).toBe(90);
    expect(PART_PRICE_FLAG_MULTIPLE).toBe(1.5);
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("Small parts up to NZ$20 are in the job's price");
    expect(agreement).toContain("your own price for one, including GST: your cost plus your own usual markup. The owner pays that price, and you get it less 3%, which covers the card fee. No receipt is needed.");
    expect(agreement).toContain("A part you pick from the list and price at more than 1.5 times its list price is looked at by our team; nothing is held for that.");
    expect(agreement).toContain("if it has not come within 7 days the part is refunded to the owner out of your payment");
    expect(agreement).toContain("Only our team sees a receipt.");
    expect(agreement).toContain("Parts you added before 23 November 2026 stay on the terms you agreed then.");
    expect(agreement).not.toMatch(/at cost|paid back to you in full|what you paid plus 20%/i);
  });
});

describe("the tradie agreement", () => {
  it("says the limits the code uses, and that declining never counts", () => {
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("Declining a job never leads to removal or to fewer offers.");
    expect(agreement).toContain("Your on-time record on jobs you accept decides who is offered network jobs first.");
    expect(agreement).toContain("Once you have arrived at 10 jobs, if fewer than 90% of your last 20 were on time");
    expect(agreement).toContain("Repeated no-shows on accepted jobs (3 in 90 days) can lead to removal from the network, but only after a conversation with you.");
    expect(agreement).toContain("up to 7 days ahead");
    expect(agreement).toContain("choosing the 2-hour window");
  });

  it("says the checks on every job, who decides a flagged one, and what a faked job costs (DECISIONS.md, 2026-11-19)", () => {
    expect(FLAG_REVIEW).toBe(3);
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("or more than 300 m from the pin, still works (phones get it wrong), but the job is flagged");
    expect(agreement).toContain("a job finished less than 10 minutes after you arrived");
    expect(agreement).toContain("If they have not answered within 48 hours, you are paid if you are trusted (10 or more finished jobs, and no other flagged job in the last 90 days)");
    expect(agreement).toContain("3 flagged jobs in 90 days put you in front of our team for a conversation. Nobody is removed automatically");
    expect(agreement).toContain("declining a job can never flag anything");
    expect(agreement).toContain("A job reported as done that was not done, including a faked location or faked photos, means removal from HostFix, and any money paid to you for it must be repaid.");
    // Only a lost chargeback found to be the tradie's fault is taken from later payouts (DECISIONS.md, 2026-11-20, second entry).
    expect(agreement.match(/from your later payments/g)).toHaveLength(1);
    expect(agreement).not.toMatch(/from your (next|future) payments/);
  });

  it("says a finished job is paid whatever the card does, the chargeback rule word for word, the knock, safety, and the 30 days (DECISIONS.md, 2026-11-20, second entry)", () => {
    expect(FEE_NOTICE_DAYS).toBe(30);
    const agreement = text(TradieAgreementPage);
    // Capped at NZ$1,000 of the job's price since 23 Nov 2026 (DECISIONS.md, 2026-11-23).
    expect(agreement).toContain("Once you finish a job the owner approved, you're paid even if their card or bank payment fails, for up to NZ$1,000 of the job's price. Chasing is our job.");
    expect(agreement).not.toMatch(/once the owner's card has been charged|when the charge succeeds/i);
    expect(agreement).toContain(
      "If we lose, our team decides whether it was your fault (bad work or a no-show). If it was, a payment not yet sent for that job is cancelled, and a payment already sent becomes a balance you owe us, taken back from your later payments, never more than 50% of any one payment; we text you when this happens, and your Pay page shows what is left. If it was not your fault, HostFix carries the loss and you are paid as normal. Any balance left when you leave HostFix must be repaid.",
    );
    expect(agreement).toContain("Guest staying: knock and wait. Don't let yourself in unless nobody answers after 5 minutes and the owner said that's OK.");
    expect(agreement).toContain("Entering an occupied property without knocking is a serious breach of this agreement.");
    expect(agreement).toContain("You manage the safety of your own work");
    expect(agreement).toContain("report it from the job screen");
    expect(agreement).toContain("the claim goes to your public liability insurer. HostFix supplies the job's photos and times.");
    expect(agreement).toContain("We give you 30 days' notice by text before a change to the platform fee applies to you.");
    expect(agreement).toContain("you are asked to agree to the new version in the app (on your home page) before your next offer");
    // The date on the page is the version a tradie agrees to.
    expect(agreement).toContain(TRADIE_AGREEMENT_VERSION);
  });
});

describe("quotes and texts (DECISIONS.md, 2026-11-20, third entry)", () => {
  it("the tradie agreement says the quote rules and the call-out credit worked by hand", () => {
    expect(HOURLY_LIMIT_CENTS).toBe(100000);
    expect(launchMarket.notDescribedHours).toBe(24);
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("That quote is only for work beyond the job described: you still do the job described, at its price.");
    expect(agreement).toContain("You are paid the call-out (NZ$190) once the owner approves your quote, or if they have not objected within 24 hours.");
    expect(agreement).toContain("Work up to NZ$1,000 is quoted in hours, in quarter hours");
    // Only four trades have a fixed rate (DECISIONS.md, 2026-11-24, second entry); every other trade quotes its own way.
    expect(agreement).toContain("Only plumber, electrician, gasfitter and handyman work has a fixed hourly rate.");
    expect(agreement).toContain("Every other trade (cleaning, gardening, building and the rest) has none: you quote extra work your own way, as one price for the work including GST, and the owner approves it before it starts");
    expect(text(TermsPage)).toContain("Every other trade (cleaning, gardening and the rest) prices extra work as one amount, and it only starts once you have said yes or it is inside your limit.");
    expect(agreement).toContain("If you need to come back, include the extra visit in your quote. There is no second call-out on the same job.");
    // 50000 quote, 22500 credit: owner 22500 + 50000 - 22500 = 50000; tradie 19000 + (27500 - 4125) = 42375.
    expect(agreement).toContain("A NZ$500 quote: the owner pays NZ$500 in all, and you get NZ$190 plus 85% of NZ$275 (NZ$233.75), NZ$423.75.");
    expect(agreement).not.toContain("This needs a quote");
  });

  it("the owner terms and privacy page say what the code does about quotes, STOP and app notifications", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("When a quote goes ahead (your yes, or inside your limit), the call-out comes off it, so you pay for the visit once.");
    expect(terms).toContain("A return visit is part of the quote, never a second call-out.");
    expect(terms).toContain("if you have not pressed \u201cThis was the job I described\u201d within 24 hours");
    const privacy = text(PrivacyPage);
    expect(privacy).toContain("You can stop texts from us at any time by replying STOP (START turns them back on).");
    expect(privacy).toContain("Notifications never contain an address or door code.");
  });
});

describe("the owner terms and privacy page (DECISIONS.md, 2026-11-20, second entry)", () => {
  it("say what the code does about cards, disputes, access, codes, hazards, damage and guests", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("we check you have a usable saved card: one on file, not expired, and no earlier charge unpaid");
    expect(terms).toContain("The tradie is paid at the usual time either way, so a charge that still fails is an amount you owe us. You cannot send new jobs until it is paid.");
    expect(terms).toContain("We look at the photos, times and locations the app recorded");
    expect(terms).toContain("We may stop an owner using HostFix if they repeatedly report work as faulty when it was plainly done properly. We will tell you why first.");
    expect(terms).toContain("If the tradie can't get in, the call-out is charged");
    expect(terms).toContain("Changing a door or lockbox code after a job is your responsibility");
    expect(terms).toContain("Under the Health and Safety at Work Act you and the tradie share a duty to keep the work safe.");
    expect(terms).toContain("the claim goes to the tradie's public liability insurer");
    expect(terms).toContain("we supply the job's photos and times");
    expect(terms).toContain("yes unless a guest is staying or you are not sure");
    expect(terms).not.toContain("Jobs cannot be logged at a property while a charge is outstanding");
    const privacy = text(PrivacyPage);
    expect(privacy).toContain("We use that number only for that job's texts");
    expect(privacy).toContain("the tradie sees only your first name");
  });
});

describe("the hold on the card, cancelling, the payout guarantee, own clients and the one in-app rule (DECISIONS.md, 2026-11-23)", () => {
  it("the agreement's numbers come from the constants and the market: NZ$1,000, 5%, 15%, the call-out pay, 2 and 3 in 90 days", () => {
    expect(PAYOUT_GUARANTEE_CENTS).toBe(100000);
    expect(launchMarket.payoutGuaranteeCents).toBe(PAYOUT_GUARANTEE_CENTS);
    expect(OWN_CLIENT_FEE_BPS).toBe(500);
    expect(launchMarket.platformFeeBps).toBe(1500);
    expect(launchMarket.diagnosisPayoutCents).toBe(19000);
    expect([PATTERN_PAIR_JOBS, PATTERN_TRADIE_CANCELS, PATTERN_DAYS]).toEqual([2, 3, 90]);
    expect(TRADIE_AGREEMENT_VERSION).toBe("27 November 2026");
  });

  it("the tradie agreement says the hold, the free cancel before Arrived (the travel is theirs), and the call-out after it", () => {
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("The job's price is held on the owner's card when the job is sent out");
    expect(agreement).toContain("If the owner cancels before you tap I have arrived , even after you tapped On my way, they pay nothing and you are not paid: the travel is yours.");
    expect(agreement).toContain("If they cancel after you tap I have arrived , they are charged the call-out and you are paid your share of it, as for a call-out (NZ$190, plus your share of any urgent, emergency or after-hours surcharge).");
  });

  it("the tradie agreement says the guarantee up to NZ$1,000, and the rest waiting until it is paid", () => {
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("you're paid even if their card or bank payment fails, for up to NZ$1,000 of the job's price");
    expect(agreement).toContain("your share of the part above NZ$1,000 waits, and is sent to you as soon as it is paid");
    expect(agreement).not.toMatch(/charged to their card in full when they approve it/);
  });
});

describe("the tiered fee and big work's 50% deposit (DECISIONS.md, 2026-11-23, second entry)", () => {
  it("the numbers come from the constants and the market, written out by hand: NZ$1,000, 3%, 50%", () => {
    expect([TIER_THRESHOLD_CENTS, ABOVE_TIER_FEE_BPS, DEPOSIT_ABOVE_CENTS, DEPOSIT_BPS]).toEqual([100000, 300, 100000, 5000]);
    expect([launchMarket.tierThresholdCents, launchMarket.aboveTierFeeBps]).toEqual([TIER_THRESHOLD_CENTS, ABOVE_TIER_FEE_BPS]);
  });

  it("the tradie agreement says the fee, with the NZ$15,000 example worked by hand: 150 + 420 = 570, 14,430 to the tradie", () => {
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("The platform fee is 15% of the first NZ$1,000 of a job's price and 3% of the part above it.");
    expect(agreement).toContain("A NZ$15,000 job: 15% of NZ$1,000 plus 3% of NZ$14,000 is NZ$570, so you get NZ$14,430.");
    expect(agreement).toContain("For your own clients it is 5% below the line and 3% above it");
    expect(agreement).toContain("take a 5% platform fee instead of 15% on the first NZ$1,000 of the job's price");
    expect(agreement).toContain("Owners HostFix introduces stay at the normal fee (15% to NZ$1,000, 3% above) for every job through the app");
  });

  it("the tradie agreement says the deposit: 50% at approval, don't start until it clears, the rest at Job done, bank or card", () => {
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("Work that takes a job over NZ$1,000 always waits for the owner's yes, even inside their limit.");
    expect(agreement).toContain("50% of the approved amount (less any of it the hold on their card already covers) is taken from them as a deposit, and you do not start until the deposit has cleared.");
    expect(agreement).toContain("which usually takes 3-4 working days to clear, or by card, which is charged straight away.");
    expect(agreement).toContain("The other 50% is taken from the owner the same way when you tap Job done.");
    expect(agreement).toContain("If the work then does not go ahead, the owner is refunded.");
  });

  it("the owner terms say how HostFix is paid, and the deposit: bank by default, card for urgent work, a few working days to clear", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("Our fee comes out of the price, never on top of it: 15% of the first NZ$1,000 of a job's price and 3% of the part above it, and 3% of parts.");
    expect(terms).toContain("Work that takes a job over NZ$1,000 always waits for your yes, even inside your limit.");
    expect(terms).toContain("50% of the approved amount (less any of it the hold on your card already covers) is taken as a deposit, and the tradie does not start until it has cleared.");
    expect(terms).toContain("from your bank account by direct debit (what we recommend: no card fees), which usually takes 3-4 working days to clear");
    expect(terms).toContain("If the debit at Job done does not go through, it is an amount you owe us, and you cannot send new jobs until it is paid");
    expect(terms).not.toMatch(/charged in full when you approve it/);
  });

  it("the tradie agreement says the 5% own-client rate in the agreed words, and the one rule in place of the 12 months", () => {
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("jobs between you and that property take a 5% platform fee instead of 15%");
    expect(agreement).toContain("5% covers the card fees (about 3%), the automatic texts and payment, and chasing late payers.");
    expect(agreement).toContain("we check that by the property's address and map pin, not by the owner's account");
    expect(agreement).toContain("however long you have known them. There is no time limit and no buyout.");
    expect(agreement).toContain("One rule: a job booked in the app is finished and paid through the app.");
    expect(agreement).toContain("can lead to removal from the network. A person decides");
    expect(agreement).toContain("our team may look at them and talk to you. That is never a removal by itself, and it is never counted as declining.");
    expect(agreement).not.toMatch(/12 months|NZ\$250|buy (an owner )?out|released for one of their properties/i);
  });

  it("the owner terms say the hold at booking, 'You're only charged once it's fixed', the free cancel before Arrived and the call-out after", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("When the job is sent out we hold its price on your saved card. You're only charged once it's fixed.");
    expect(terms).toContain("When a job is sent out, we hold the price you saw on your card: the menu price with GST and any urgent, emergency or after-hours charge, or for a job not on the menu the NZ$225 call-out.");
    expect(terms).toContain("If your card declines the hold, the job is not sent");
    expect(terms).toContain("Until the tradie taps “I have arrived”, even when they are on the way, it is free: the hold is let go and you pay nothing.");
    expect(terms).toContain("After they have arrived, cancelling charges the call-out");
    const privacy = text(PrivacyPage);
    expect(privacy).toContain("If a tradie invites you as their client, or an owner invites their own tradie");
  });

  it("say what Emergency costs, that it is charged and paid only on time, stacks with after hours, steps down, and the tradie's own hours (DECISIONS.md, 2026-11-26, third entry)", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("Emergency : on site within 1 hour, NZ$150 more");
    expect(terms).toContain("more than 1 hour after the job was sent out, the NZ$150 emergency surcharge is not charged");
    expect(terms).toContain(`If no tradie has taken an emergency ${launchMarket.emergencyStepDownMinutes} minutes after it was sent out`);
    expect(terms).toContain("for NZ$100 less: the urgent surcharge replaces the emergency one");
    expect(terms).toContain("at 9pm an emergency carries both");
    expect(terms).toContain("No membership includes emergency.");
    expect(terms).toContain("A job is only offered to tradies who are inside their hours at that moment.");
    const agreement = text(TradieAgreementPage);
    expect(agreement).toContain("The emergency share (NZ$127.50) is paid only if you tap I have arrived within 1 hour");
    expect(agreement).toContain("is offered to every tradie in the trade who is inside their hours, all at once");
    expect(agreement).toContain("We only offer you jobs, and only text or notify you about offers, inside those hours on those days.");
    expect(agreement).toContain("there is nothing extra to opt in to");
  });

  it("the owner terms say an account and properties can be set up before an area opens: free, no card, an email the day bookings open (DECISIONS.md, 2026-11-27, second entry)", () => {
    const terms = text(TermsPage);
    expect(terms).toContain("Last updated 1 December 2026");
    expect(terms).toContain("You can make your account and add your properties before HostFix opens in your area. That costs nothing.");
    expect(terms).toContain("No card is taken and no job can be booked until bookings open there. Once you have added a property in an area, we email you the day bookings open there, and you add your card then.");
  });
});
