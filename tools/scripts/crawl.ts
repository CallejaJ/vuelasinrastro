// One crawler run: refresh fares, evaluate alert rules and send Telegram alerts.
// Run with `npm run crawl`; GitHub Actions runs it on a schedule (.github/workflows/crawl.yml).
import "./loadEnv";
import { runCrawl } from "@/lib/services/crawl";
import { closeDb } from "@/lib/db/client";

runCrawl()
  .then((report) => {
    console.log("Crawl finished:", report);
    // Fail the GitHub run only when nothing worked, so a single flaky source shows as a log line.
    const allQueriesFailed = report.queries > 0 && report.failedQueries === report.queries;
    const allRulesFailed = report.rules > 0 && report.failedRules === report.rules;
    if (allQueriesFailed || allRulesFailed) process.exitCode = 1;
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(closeDb);
