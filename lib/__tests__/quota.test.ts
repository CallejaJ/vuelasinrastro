import { canSpendSearch } from "@/lib/domain/quota";

const base = { usedToday: 0, dailyCap: 8, usedThisMonth: 0, monthlyCap: 250, providerRemaining: 250 };

describe("canSpendSearch", () => {
  it("permite gastar con cupo libre", () => {
    expect(canSpendSearch(base).allowed).toBe(true);
  });
  it("bloquea al llegar al tope diario, al mensual o si SerpApi dice 0", () => {
    expect(canSpendSearch({ ...base, usedToday: 8 }).allowed).toBe(false);
    expect(canSpendSearch({ ...base, usedThisMonth: 250 }).allowed).toBe(false);
    expect(canSpendSearch({ ...base, providerRemaining: 0 }).allowed).toBe(false);
  });
  it("si no se pudo consultar SerpApi, decide con el contador propio", () => {
    expect(canSpendSearch({ ...base, providerRemaining: null }).allowed).toBe(true);
  });
});
