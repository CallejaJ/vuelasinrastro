import { toPlaces } from "@/lib/providers/places";

describe("toPlaces", () => {
  it("keeps cities and airports with a valid IATA code", () => {
    const places = toPlaces([
      { type: "city", code: "BCN", name: "Barcelona", country_name: "Spain" },
      { type: "airport", code: "AGP", name: "Malaga Airport", city_name: "Malaga", country_name: "Spain" },
      { type: "country", code: "ES", name: "Spain" },
      { type: "city", code: "bad", name: "Broken" },
    ]);
    expect(places).toEqual([
      { code: "BCN", name: "Barcelona", type: "city", city: null, country: "Spain" },
      { code: "AGP", name: "Malaga Airport", type: "airport", city: "Malaga", country: "Spain" },
    ]);
  });

  it("returns an empty list for an unexpected payload", () => {
    expect(toPlaces({ error: "oops" })).toEqual([]);
  });

  it("returns at most eight places", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ type: "city", code: `A${String.fromCharCode(65 + i)}A`, name: `City ${i}` }));
    expect(toPlaces(many)).toHaveLength(8);
  });
});
