"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import Field from "./Field";

/** Login card shown over the blurred dashboard. Posts to /api/auth/login, which sets the session cookie. */
export default function LoginOverlay({ failed }: { failed: boolean }) {
  const { t } = useLang();
  const [pending, setPending] = useState(false);

  return (
    <div className="login-overlay">
      <section className="panel login-card" role="dialog" aria-modal="true" aria-labelledby="login-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="login-logo" src="/images/logo.svg" alt="" width={56} height={56} />
        <h2 id="login-title">{t("loginTitle", SITE_NAME)}</h2>
        <p className="panel-sub">{t("loginSub")}</p>
        <form method="post" action="/api/auth/login" onSubmit={() => setPending(true)}>
          <Field label={t("loginUser")}>
            <input type="text" name="user" autoComplete="username" required autoFocus />
          </Field>
          <Field label={t("loginPassword")}>
            <input type="password" name="password" autoComplete="current-password" required />
          </Field>
          {failed && (
            <p className="login-error" role="alert">
              {t("loginFailed")}
            </p>
          )}
          <div className="actions">
            <button type="submit" className="primary" disabled={pending}>
              <span className="btn-content">{pending ? t("loginPending") : t("loginSubmit")}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
