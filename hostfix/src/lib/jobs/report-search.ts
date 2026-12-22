/**
 * THE SEARCH BOX ON THE REPORT FORM. People type what they see ("leak", "tv",
 * "aircon"), not what the menu calls it, so a job is found by its name, its
 * group, and the everyday words below. Runs on the phone: nothing is sent.
 */

export type Searchable = { name: string; tradeLabel: string };

/** Everyday words for jobs whose menu name says it differently. Matched on the job's name. */
const ALSO_CALLED: [RegExp, string][] = [
  [/dripping tap|outside tap|shower head/i, "leak faucet mixer"],
  [/toilet/i, "loo flush cistern"],
  [/blocked|unblocked/i, "clogged drain sink overflow"],
  [/hot water/i, "cold shower cylinder boiler"],
  [/burst pipe/i, "leak flood water"],
  [/roof leak/i, "ceiling water drip"],
  [/reseal a shower/i, "silicone mould leak"],
  [/heat pump/i, "aircon air conditioning heater heating cold"],
  [/tripping circuit/i, "no power fuse breaker outage"],
  [/power point/i, "socket plug outlet"],
  [/light/i, "lamp bulb"],
  [/smoke alarm/i, "beeping detector fire"],
  [/wi-fi/i, "wifi internet television"],
  [/tv wall mount/i, "television bracket"],
  [/lockout/i, "locked out keys"],
  [/lock re-key|lost key/i, "keys lockbox"],
  [/appliance fault/i, "washing machine freezer microwave"],
  [/oven/i, "stove hob cooker"],
  [/turnover/i, "cleaner guests checkout"],
  [/spa/i, "hot tub jacuzzi"],
  [/burner/i, "fire fireplace flue"],
  [/rats or mice/i, "mouse rodent pest"],
  [/ant or spider|wasp/i, "insects bugs bees pest"],
  [/lawn/i, "grass mowing"],
  [/rubbish/i, "junk trash dump"],
  [/broken window/i, "glass smashed cracked"],
  [/snow/i, "ice shovel"],
  [/couch/i, "sofa"],
];

/** Words that say nothing about which job it is. */
const FILLER = new Set("a an the my our is are it its in on of to at and or for with has have not no working work broken wont won't doesnt doesn't cant can't need needs fix up".split(" "));

const wordsOf = (text: string) => text.toLowerCase().replace(/[’']/g, "'").replace(/wi-fi/g, "wifi").split(/[^a-z0-9']+/).filter(Boolean);

/** "leaking" finds "leak", and "dish" finds "dishwasher". */
const sameWord = (typed: string, word: string) => word.startsWith(typed) || (word.length >= 4 && typed.startsWith(word));

/** The jobs that match the most of what was typed, those matching by name first. Otherwise in the menu's own order. */
export function searchJobs<T extends Searchable>(items: T[], query: string): T[] {
  const all = wordsOf(query);
  const useful = all.filter((word) => !FILLER.has(word));
  const typed = useful.length > 0 ? useful : all;
  if (typed.length === 0) return [];
  const scored = items.map((item) => {
    const name = wordsOf(item.name);
    const other = wordsOf([item.tradeLabel, ...ALSO_CALLED.filter(([pattern]) => pattern.test(item.name)).map(([, words]) => words)].join(" "));
    const inName = typed.filter((word) => name.some((candidate) => sameWord(word, candidate))).length;
    const found = typed.filter((word) => [...name, ...other].some((candidate) => sameWord(word, candidate))).length;
    return { item, found, inName };
  });
  const best = Math.max(0, ...scored.map((entry) => entry.found));
  if (best === 0) return [];
  return scored.filter((entry) => entry.found === best).sort((a, b) => b.inName - a.inName).map((entry) => entry.item);
}
