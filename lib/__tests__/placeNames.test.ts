import { googleFlightsIds, toCityAirports, toPlaceNames } from "@/lib/providers/placeNames";

const countries = [
  { code: "IT", name: "Italia", name_translations: { en: "Italy" } },
  { code: "ES", name: "España", name_translations: { en: "Spain" } },
];
const cities = [
  { code: "MIL", name: "Milán", name_translations: { en: "Milan" }, country_code: "IT" },
  { code: "PMI", name: "Palma de Mallorca", name_translations: { en: "Palma de Mallorca" }, country_code: "ES" },
];
const airports = [
  { code: "PMI", name: "Palma Mallorca", name_translations: { en: "Palma de Mallorca Airport" }, city_code: "PMI", country_code: "ES" },
  { code: "BGY", name: "Bérgamo", name_translations: { en: "Orio al Serio" }, city_code: "MIL", country_code: "IT" },
];

describe("toPlaceNames", () => {
  const names = toPlaceNames(cities, airports, countries);

  it("names city codes in both languages with their country", () => {
    expect(names.get("MIL")).toEqual({ city: { es: "Milán", en: "Milan" }, country: { es: "Italia", en: "Italy" }, airport: null });
  });

  it("keeps the city for an airport code and adds the airport name", () => {
    expect(names.get("PMI")?.city.es).toBe("Palma de Mallorca");
    expect(names.get("PMI")?.airport).toBe("Palma de Mallorca Airport");
    expect(names.get("BGY")?.city.en).toBe("Milan");
  });

  it("returns an empty map for unexpected payloads", () => {
    expect(toPlaceNames(null, {}, "x").size).toBe(0);
  });
});

describe("toCityAirports", () => {
  it("lists flightable airports per city and skips stations and closed airports", () => {
    const byCity = toCityAirports([
      { code: "FCO", city_code: "ROM", iata_type: "airport", flightable: true },
      { code: "CIA", city_code: "ROM", iata_type: "airport", flightable: true },
      { code: "XRJ", city_code: "ROM", iata_type: "railway", flightable: false },
      { code: "OLD", city_code: "ROM", iata_type: "airport", flightable: false },
    ]);
    expect(byCity.get("ROM")).toEqual(["FCO", "CIA"]);
  });
});

describe("googleFlightsIds", () => {
  const byCity = new Map([["ROM", ["FCO", "CIA"]], ["PMI", ["PMI"]]]);
  it("expands city codes and keeps airport codes", () => {
    expect(googleFlightsIds("ROM", byCity)).toBe("FCO,CIA");
    expect(googleFlightsIds("PMI", byCity)).toBe("PMI");
    expect(googleFlightsIds("AGP", byCity)).toBe("AGP");
  });
});
