import { Suspense } from "react";
import { QuotaSection, RulesSection } from "@/components/SidebarData";
import Workspace from "@/components/Workspace";

export default function Page() {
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
        </>
      }
    />
  );
}
