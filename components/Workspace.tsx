"use client";

import { useState } from "react";
import RuleForm, { EMPTY_DRAFT, type RuleDraft } from "./RuleForm";
import SearchPanel from "./SearchPanel";

/** Joins search and the alert form so an alert can be created from a search result. */
export default function Workspace({ sidebar }: { sidebar: React.ReactNode }) {
  const [draft, setDraft] = useState<{ value: RuleDraft; version: number }>({ value: EMPTY_DRAFT, version: 0 });

  return (
    <div className="grid">
      <div className="stack">
        <SearchPanel
          onCreateRule={(value) => {
            setDraft((d) => ({ value, version: d.version + 1 }));
            document.getElementById("rule-form")?.scrollIntoView({ behavior: "smooth" });
          }}
        />
      </div>
      <div className="stack">
        <RuleForm key={draft.version} draft={draft.value} />
        {sidebar}
      </div>
    </div>
  );
}
