// Runs by itself every 15 minutes (the schedule is in netlify.toml).
// Every run asks the phone side (LeadHive's own tracking numbers) to check itself, and emails Joe when
// something is wrong. The first run of each hour also refreshes the second copy of every call, kept in a
// private Supabase Storage bucket. Four times a day that copy looks back 45 days instead of 3.
// Does nothing until LEADHIVE_CALLS_FEED and LEADHIVE_CALLS_KEY are set in Netlify.
const { runSafety } = require("./_shared/safety");

exports.handler = async () => {
  try {
    const now = new Date(), hourly = now.getUTCMinutes() < 15;
    const result = await runSafety({ backup: hourly, deep: hourly && now.getUTCHours() % 6 === 0 });
    const news = result.ok && (result.emailed || result.email_error || result.store_error || (result.backup && (!result.backup.ok || result.backup.written)) || (result.check && result.check.error));
    if (news) console.log("calls-safety", JSON.stringify(result));
  } catch (e) {
    console.error("calls-safety failed:", e.message); // the next run tries again
  }
  return { statusCode: 200, body: "" };
};
