/**
 * fetch with retries for flaky networks (ECONNRESET, timeouts) and temporary 5xx/429 answers.
 * Waits 0.5 s, 1 s, 2 s… between attempts. The final error names the source, so a crawler log
 * says which provider failed instead of a bare "fetch failed".
 */
export interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function fetchWithRetry(
  source: string,
  url: string | URL,
  init?: RequestInit,
  { attempts = 3, baseDelayMs = 500, fetchImpl = fetch, sleep = wait }: RetryOptions = {},
): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const last = attempt >= attempts;
    try {
      const res = await fetchImpl(url, init);
      if (!last && (res.status >= 500 || res.status === 429)) {
        await sleep(baseDelayMs * 2 ** (attempt - 1));
        continue;
      }
      return res;
    } catch (err) {
      if (last) {
        const reason = err instanceof Error ? (err.cause instanceof Error ? err.cause.message : err.message) : String(err);
        throw new Error(`${source}: request failed after ${attempts} attempts (${reason})`, { cause: err });
      }
      await sleep(baseDelayMs * 2 ** (attempt - 1));
    }
  }
}
