import { fetchWithRetry } from "@/lib/net/retry";

const noSleep = async () => {};
const reset = () => Object.assign(new TypeError("fetch failed"), { cause: new Error("read ECONNRESET") });

describe("fetchWithRetry", () => {
  it("retries network errors and returns the first good answer", async () => {
    const fetchImpl = jest.fn().mockRejectedValueOnce(reset()).mockResolvedValueOnce(new Response("ok"));
    const res = await fetchWithRetry("Telegram", "https://x", undefined, { fetchImpl, sleep: noSleep });
    expect(await res.text()).toBe("ok");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("retries 5xx but returns the last answer when attempts run out", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(new Response("busy", { status: 503 }));
    const res = await fetchWithRetry("Travelpayouts", "https://x", undefined, { fetchImpl, sleep: noSleep, attempts: 3 });
    expect(res.status).toBe(503);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("does not retry client errors", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(new Response("bad", { status: 400 }));
    await fetchWithRetry("SerpApi", "https://x", undefined, { fetchImpl, sleep: noSleep });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("names the source and the cause when every attempt fails", async () => {
    const fetchImpl = jest.fn().mockRejectedValue(reset());
    await expect(fetchWithRetry("SerpApi", "https://x", undefined, { fetchImpl, sleep: noSleep, attempts: 2 })).rejects.toThrow(
      "SerpApi: request failed after 2 attempts (read ECONNRESET)",
    );
  });
});
