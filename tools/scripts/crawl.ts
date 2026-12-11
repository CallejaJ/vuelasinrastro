// One crawler run: refresh fares, evaluate alert rules and send Telegram alerts.
// Run with `npm run crawl`; GitHub Actions runs it on a schedule (.github/workflows/crawl.yml).
import "dotenv/config";
import { runCrawl } from "@/lib/services/crawl";
import { closeDb } from "@/lib/db/client";

runCrawl()
  .then((report) => {
    console.log("Crawl finished:", report);
    if (report.queries > 0 && report.failedQueries === report.queries) process.exitCode = 1;
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(closeDb);
