// Runs by itself every 5 minutes (the schedule is in netlify.toml) and collects finished calls from
// LeadHive's own tracking numbers. Most runs look back 3 days. Four times a day one looks back 45 days,
// so a call is still picked up after a long outage on either side.
// Does nothing until LEADHIVE_CALLS_FEED and LEADHIVE_CALLS_KEY are set in Netlify.
const { syncCalls, MAX_HOURS } = require("./_shared/calls");

exports.handler = async () => {
  try {
    const now = new Date();
    const deep = now.getUTCHours() % 6 === 0 && now.getUTCMinutes() < 5;
    const result = await syncCalls({ hours: deep ? MAX_HOURS : 72 });
    if (result.ok && (result.added || result.updated || result.skipped)) console.log("calls-pull", JSON.stringify(result));
  } catch (e) {
    console.error("calls-pull failed:", e.message); // the next run tries again
  }
  return { statusCode: 200, body: "" };
};
