import { describe, expect, it } from "vitest";
import menu from "../../seed/menu-queenstown.json";
import { menuGroup } from "@/lib/markets/menu-groups";
import { searchJobs } from "@/lib/jobs/report-search";

const items = menu.items.map((item) => ({ name: item.name, tradeLabel: menuGroup(item) }));
const names = (query: string) => searchJobs(items, query).map((item) => item.name);

describe("the search box on the report form", () => {
  it.each([
    ["tap", "Dripping tap or tap washer"],
    ["leaking tap", "Dripping tap or tap washer"],
    ["heat pump", "Heat pump fault diagnosis"],
    ["aircon", "Heat pump fault diagnosis"],
    ["heat pump not working", "Heat pump fault diagnosis"],
    ["no hot water", "No hot water, first-hour diagnosis"],
    ["wifi", "Wi-Fi router reset and smart TV setup"],
    ["toilet wont flush", "Running toilet or cistern repair"],
    ["washing machine", "Appliance fault diagnosis: washer, dryer, dishwasher, fridge"],
    ["hot tub", "Spa not heating or not running, first-hour diagnosis"],
    ["mouse", "Rats or mice: baiting and entry check, first visit"],
    ["LOCKED OUT", "Lockout, business hours"],
  ])("%s finds %s", (query, expected) => {
    expect(names(query)).toContain(expected);
  });

  it("puts jobs that match by name before those that match by an everyday word", () => {
    expect(names("tap")[0]).toMatch(/tap/i);
  });

  it("finds nothing for nonsense or an empty box", () => {
    expect(names("zzzz")).toEqual([]);
    expect(names("  ")).toEqual([]);
  });
});
