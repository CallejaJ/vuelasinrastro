import { toAirlineNames } from "@/lib/providers/airlines";

describe("toAirlineNames", () => {
  it("maps codes to names, falling back to the English translation", () => {
    const names = toAirlineNames([
      { code: "V7", name: null, name_translations: { en: "Volotea" } },
      { code: "FR", name: "Ryanair", name_translations: { en: "Ryanair DAC" } },
      { code: null, name: "No code" },
      { code: "XX", name: null, name_translations: null },
    ]);
    expect(Object.fromEntries(names)).toEqual({ V7: "Volotea", FR: "Ryanair" });
  });
  it("returns an empty map for an unexpected payload", () => {
    expect(toAirlineNames({ error: true }).size).toBe(0);
  });
});
