import { describe, expect, it } from "vitest";
import { parsePropertyRows } from "@/lib/properties/import";

/**
 * Pasting a list of properties (src/lib/properties/import.ts). A manager with 60 places usually has a list of
 * addresses, not names, so a line that starts with a street address is read without a name column (30 Nov 2026).
 */
describe("pasting a list of addresses with no names", () => {
  const ready = (pasted: string) => parsePropertyRows(pasted).rows.map((row) => ({ name: row.name, address: row.addressLine1, suburb: row.suburb, postcode: row.postcode, access: row.accessNotes, problems: row.problems }));

  it("reads address, suburb, postcode and uses the address as the name", () => {
    expect(ready("14B Lake Esplanade, Queenstown, 9300\n27 Atley Road, Arthurs Point, 9371, Key safe by the back door")).toEqual([
      { name: "14B Lake Esplanade", address: "14B Lake Esplanade", suburb: "Queenstown", postcode: "9300", access: "", problems: [] },
      { name: "27 Atley Road", address: "27 Atley Road", suburb: "Arthurs Point", postcode: "9371", access: "Key safe by the back door", problems: [] },
    ]);
  });

  it("reads cells copied from a spreadsheet (tabs), units and slashes, and skips an Address heading", () => {
    expect(ready("Address\tSuburb\tPostcode\n3/27 Atley Road\tArthurs Point\t9371\nUnit 4 12 Hallenstein Street\tQueenstown\t9300")).toEqual([
      { name: "3/27 Atley Road", address: "3/27 Atley Road", suburb: "Arthurs Point", postcode: "9371", access: "", problems: [] },
      { name: "Unit 4 12 Hallenstein Street", address: "Unit 4 12 Hallenstein Street", suburb: "Queenstown", postcode: "9300", access: "", problems: [] },
    ]);
  });

  it("still reads a line with a name exactly as before, even a name that starts with a number", () => {
    expect(ready("Lakeview Apartment, 14B Lake Esplanade, Queenstown, 9300, Lockbox 4821\n12 Apostles Lodge, 5 Lake Road, Frankton, 9300")).toEqual([
      { name: "Lakeview Apartment", address: "14B Lake Esplanade", suburb: "Queenstown", postcode: "9300", access: "Lockbox 4821", problems: [] },
      { name: "12 Apostles Lodge", address: "5 Lake Road", suburb: "Frankton", postcode: "9300", access: "", problems: [] },
    ]);
  });

  it("says what is missing when an address has no suburb, rather than guessing one", () => {
    expect(ready("14B Lake Esplanade")).toEqual([{ name: "14B Lake Esplanade", address: "14B Lake Esplanade", suburb: "", postcode: "", access: "", problems: ["No suburb or town."] }]);
  });

  it("takes 63 addresses in one go", () => {
    const { rows, tooMany } = parsePropertyRows(Array.from({ length: 63 }, (_, index) => `${index + 1} Fernhill Road, Fernhill, 9300`).join("\n"));
    expect(tooMany).toBe(false);
    expect(rows).toHaveLength(63);
    expect(rows.every((row) => row.problems.length === 0)).toBe(true);
    expect(rows[62]).toMatchObject({ name: "63 Fernhill Road", suburb: "Fernhill" });
  });
});
