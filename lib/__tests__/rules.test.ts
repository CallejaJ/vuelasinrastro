import { cheapestPerDestinationAndDate, isWorthChecking, needsLiveCheck, offerFitsRule, offerMatchesRule, queriesForRule } from "@/lib/domain/rules";
import type { AlertRule, Offer } from "@/lib/domain/types";

const rule: AlertRule = {
  id: 1, origin: "MAD", destination: null, month: "2027-03", departDate: null,
  maxPriceEur: 40, oneWay: true, directOnly: false, active: true, lastPrice: null, lastLiveCheckOn: null,
};
const offer: Offer = { origin: "MAD", destination: "LIS", departDate: "2027-03-14", priceEur: 35, transfers: 0 };

describe("offerMatchesRule", () => {
  it("acepta cualquier destino bajo el precio en el mes de la regla", () => {
    expect(offerMatchesRule(rule, offer)).toBe(true);
  });
  it("rechaza otro mes, otro origen o un precio superior", () => {
    expect(offerMatchesRule(rule, { ...offer, departDate: "2027-04-01" })).toBe(false);
    expect(offerMatchesRule(rule, { ...offer, origin: "BCN" })).toBe(false);
    expect(offerMatchesRule(rule, { ...offer, priceEur: 40.01 })).toBe(false);
  });
  it("respeta destino concreto y solo directos", () => {
    expect(offerMatchesRule({ ...rule, destination: "OPO" }, offer)).toBe(false);
    expect(offerMatchesRule({ ...rule, directOnly: true }, { ...offer, transfers: 1 })).toBe(false);
  });
});

describe("queriesForRule", () => {
  it("sin mes consulta el actual y el siguiente, también al cambiar de año", () => {
    const qs = queriesForRule({ ...rule, month: null }, new Date("2026-12-11T10:00:00Z"));
    expect(qs.map((q) => q.departure)).toEqual(["2026-12", "2027-01"]);
    expect(qs[0].destination).toBeUndefined();
  });
});

describe("isWorthChecking", () => {
  it("trata ofertas nuevas y bajadas de al menos un 5 %", () => {
    expect(isWorthChecking(30, null)).toBe(true);
    expect(isWorthChecking(30, 31)).toBe(false);
    expect(isWorthChecking(28.5, 30)).toBe(true);
  });
});

describe("cheapestPerDestinationAndDate", () => {
  it("deja la más barata de cada destino y fecha, ordenadas", () => {
    const result = cheapestPerDestinationAndDate([
      offer, { ...offer, priceEur: 20 }, { ...offer, destination: "OPO", priceEur: 25 },
    ]);
    expect(result.map((o) => [o.destination, o.priceEur])).toEqual([["LIS", 20], ["OPO", 25]]);
  });
});

describe("exact-day rules", () => {
  const dayRule: AlertRule = { ...rule, destination: "NTE", month: null, departDate: "2027-02-21" };
  const fare: Offer = { origin: "MAD", destination: "NTE", departDate: "2027-02-21", priceEur: 55 };

  it("fit only that day, whatever the price, and query only that day", () => {
    expect(offerFitsRule(dayRule, fare)).toBe(true);
    expect(offerFitsRule(dayRule, { ...fare, departDate: "2027-02-22" })).toBe(false);
    expect(offerMatchesRule(dayRule, fare)).toBe(false);
    expect(queriesForRule(dayRule, new Date("2026-12-11T10:00:00Z")).map((q) => q.departure)).toEqual(["2027-02-21"]);
  });

  it("get one live check a day, only before the flight and with a destination", () => {
    expect(needsLiveCheck(dayRule, "2026-12-11")).toBe(true);
    expect(needsLiveCheck({ ...dayRule, lastLiveCheckOn: "2026-12-11" }, "2026-12-11")).toBe(false);
    expect(needsLiveCheck(dayRule, "2027-02-22")).toBe(false);
    expect(needsLiveCheck({ ...dayRule, destination: null }, "2026-12-11")).toBe(false);
    expect(needsLiveCheck(rule, "2026-12-11")).toBe(false);
  });
});
