import { escapeHtml, formatAlert } from "@/lib/notify/alertMessage";
import type { AlertRule, Offer } from "@/lib/domain/types";

const rule: AlertRule = {
  id: 1, origin: "MAD", destination: null, month: "2027-03",
  maxPriceEur: 40, oneWay: true, directOnly: false, active: true, departDate: null, lastPrice: null, lastLiveCheckOn: null,
};
const lis: Offer = { origin: "MAD", destination: "LIS", departDate: "2027-03-14", priceEur: 35, bookingUrl: "https://www.aviasales.com/x?a=1&b=2" };
const opo: Offer = { ...lis, destination: "OPO", priceEur: 38 };

describe("formatAlert", () => {
  it("marks the first offer as verified with the live price and the rest as unverified", () => {
    const text = formatAlert(rule, [lis, opo], { status: "verified", priceEur: 33, url: "https://g.co/f" }, "es");
    expect(text).toContain("MAD → cualquier sitio en 2027-03 por menos de 40 €");
    expect(text).toContain("<b>33 €</b> MAD → LIS");
    expect(text).toContain("verificado en Google Flights");
    expect(text).toContain("<b>38 €</b> MAD → OPO");
    expect(text).toContain("precio sin verificar");
  });

  it("shows city and airline names when they are known", () => {
    const named: Offer = {
      ...lis,
      destination: "MIL",
      airline: "FR",
      airlineName: "Ryanair",
      destinationName: { city: { es: "Milán", en: "Milan" }, country: null, airport: null },
    };
    expect(formatAlert(rule, [named], null, "es")).toContain("<b>35 €</b> MAD → Milán (MIL) · 2027-03-14 · Ryanair");
    expect(formatAlert(rule, [named], null, "en")).toContain("MAD → Milan (MIL)");
  });

  it("escapes URLs so Telegram HTML stays valid", () => {
    expect(formatAlert(rule, [lis], null, "en")).toContain('href="https://www.aviasales.com/x?a=1&amp;b=2"');
  });
});

describe("escapeHtml", () => {
  it("escapes the characters Telegram HTML parse mode needs", () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  });
});
