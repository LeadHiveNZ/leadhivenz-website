/**
 * TURNS A LIST OF HAND-WRITTEN EMAILS INTO THE FORM THE EMAIL SERVICE SENDS.
 *
 *   node scripts/outreach-email.ts emails.json > ready.json
 *
 * emails.json is a list: [{ "to": "name@example.com", "subject": "...", "email": { greeting, before, button, after, signOff } }]
 * (the "email" part is described in src/lib/outreach/email.ts). The output is the same list with "html" and "text"
 * filled in, from hello@hostfix.co.nz, ready for the email service's batch send. Nothing is sent by this script.
 *
 * It refuses any email whose words carry a web address: the button carries the link (see the rule in that file).
 */
import { readFileSync } from "node:fs";
import { outreachEmail, type OutreachEmail } from "../src/lib/outreach/email.ts";

type Item = { to: string; subject: string; email: OutreachEmail };

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/outreach-email.ts emails.json");
  process.exit(1);
}
const items = JSON.parse(readFileSync(file, "utf8")) as Item[];
const ready = items.map((item) => ({
  to: [item.to],
  from: "Joe at HostFix <hello@hostfix.co.nz>",
  replyTo: ["hello@hostfix.co.nz"],
  subject: item.subject,
  ...outreachEmail(item.email),
}));
process.stdout.write(`${JSON.stringify(ready, null, 2)}\n`);
