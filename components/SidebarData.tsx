import { connection } from "next/server";
import { listRules } from "@/lib/db/repositories";
import { quotaStatus } from "@/lib/services/prices";
import DatabaseErrorPanel from "./DatabaseErrorPanel";
import QuotaCard from "./QuotaCard";
import RulesList from "./RulesList";

// Server components that read the database at request time; render them inside <Suspense>.
// A database failure replaces only the affected panel, so search keeps working.

export async function QuotaSection() {
  await connection();
  try {
    return <QuotaCard quota={await quotaStatus()} />;
  } catch (err) {
    console.error(err);
    return <DatabaseErrorPanel title="quotaTitle" />;
  }
}

export async function RulesSection() {
  await connection();
  try {
    return <RulesList rules={await listRules()} />;
  } catch (err) {
    console.error(err);
    return <DatabaseErrorPanel title="alertsTitle" />;
  }
}
