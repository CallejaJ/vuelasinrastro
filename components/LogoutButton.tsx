"use client";

import { useLang } from "@/lib/i18n";

/** Ends the session cookie and returns to the locked view. */
export default function LogoutButton() {
  const { t } = useLang();
  return (
    <form method="post" action="/api/auth/logout" className="logout-form">
      <button type="submit" className="secondary compact">
        {t("logout")}
      </button>
    </form>
  );
}
