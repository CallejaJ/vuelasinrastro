import { Suspense } from "react";
import { cookies } from "next/headers";
import { QuotaSection, RulesSection } from "@/components/SidebarData";
import LoginOverlay from "@/components/LoginOverlay";
import LogoutButton from "@/components/LogoutButton";
import QuotaCard from "@/components/QuotaCard";
import RulesList from "@/components/RulesList";
import Workspace from "@/components/Workspace";
import { SESSION_COOKIE, isAuthenticated } from "@/lib/auth/session";
import type { AlertRule, QuotaStatus } from "@/lib/domain/types";

// Placeholder values for the locked view: the blur can be removed with DevTools,
// so nothing from the database or the providers is ever rendered without a session.
const SAMPLE_QUOTA: QuotaStatus = { usedToday: 2, dailyCap: 8, usedThisMonth: 37, monthlyCap: 250, providerRemaining: 213 };
const SAMPLE_RULE: AlertRule = {
  id: 0, origin: "MAD", destination: null, month: null, departDate: null, maxPriceEur: 40, oneWay: true,
  directOnly: false, active: true, lastPrice: null, lastLiveCheckOn: null,
};
const SAMPLE_RULES: AlertRule[] = [
  { ...SAMPLE_RULE, id: 1, origin: "MAD", maxPriceEur: 40 },
  { ...SAMPLE_RULE, id: 2, origin: "BCN", destination: "LON", departDate: "2027-03-14", maxPriceEur: 60, directOnly: true },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const authed = await isAuthenticated((await cookies()).get(SESSION_COOKIE)?.value);

  if (!authed) {
    const { login } = await searchParams;
    return (
      <>
        <div className="locked-dashboard" inert aria-hidden="true">
          <Workspace
            sidebar={
              <>
                <QuotaCard quota={SAMPLE_QUOTA} />
                <RulesList rules={SAMPLE_RULES} />
              </>
            }
          />
        </div>
        <LoginOverlay failed={login === "failed"} />
      </>
    );
  }

  return (
    <Workspace
      sidebar={
        <>
          <Suspense fallback={<section className="panel loading-panel" aria-busy="true" />}>
            <QuotaSection />
          </Suspense>
          <Suspense fallback={<section className="panel loading-panel" aria-busy="true" />}>
            <RulesSection />
          </Suspense>
          <LogoutButton />
        </>
      }
    />
  );
}
