import { after, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth/session";
import { runCrawl } from "@/lib/services/crawl";

// A run took ~25 s on GitHub Actions; leave room for slow providers and retries.
export const maxDuration = 60;

/**
 * Runs the crawler on Vercel. GitHub's own schedule skips runs on quiet repositories, so this
 * endpoint is also called by Vercel Cron (daily) and by an external pinger every few hours.
 * Callers send `Authorization: Bearer <CRON_SECRET>`, which is what Vercel Cron does by itself.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Set CRON_SECRET", { status: 503 });
  if (!safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Answer at once and crawl afterwards: pingers such as cron-job.org give up after 30 s.
  after(async () => {
    try {
      console.log("[cron] Crawl finished:", await runCrawl());
    } catch (err) {
      console.error("[cron] Crawl failed:", err);
    }
  });
  return Response.json({ started: true }, { status: 202 });
}
