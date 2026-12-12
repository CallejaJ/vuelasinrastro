import { directDestinations } from "@/lib/domain/routes";

const byCity = new Map([
  ["MIL", ["MXP", "BGY", "LIN"]],
  ["LON", ["LGW", "STN"]],
  ["AGP", ["AGP"]],
  ["BIO", ["BIO"]],
]);
const route = (dep: string, arr: string, extra = {}) => ({ departure_airport_iata: dep, arrival_airport_iata: arr, transfers: 0, codeshare: false, ...extra });

describe("directDestinations", () => {
  it("groups arrival airports by city and keeps only direct, non-codeshare routes", () => {
    const routes = [
      route("AGP", "BGY"),
      route("AGP", "MXP"),
      route("AGP", "STN"),
      route("AGP", "BIO"),
      route("AGP", "OPO", { transfers: 1 }),
      route("AGP", "FAO", { codeshare: true }),
      route("MAD", "LIS"),
      route("AGP", "TXL"),
    ];
    expect(directDestinations(routes, ["AGP"], byCity)).toEqual(["BIO", "LON", "MIL"]);
  });

  it("uses every airport of a city origin and skips routes back to the same city", () => {
    const routes = [route("LGW", "AGP"), route("STN", "BGY"), route("STN", "LGW")];
    expect(directDestinations(routes, ["LON", "LGW", "STN"], byCity)).toEqual(["AGP", "MIL"]);
  });

  it("returns nothing for an unexpected payload", () => {
    expect(directDestinations({}, ["AGP"], byCity)).toEqual([]);
  });
});
