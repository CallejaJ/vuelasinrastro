import { env } from "@/lib/env";
import { fetchWithRetry } from "@/lib/net/retry";

/** Sends an HTML message to the configured chat. Without a token or chat id it only logs the message. */
export async function sendTelegram(html: string): Promise<void> {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = env();
  if (!token || !chatId) {
    console.warn("[telegram] TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing; alert not sent:\n" + html);
    return;
  }
  const res = await fetchWithRetry("Telegram", `https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
  });
  if (!res.ok) throw new Error(`Telegram returned ${res.status}: ${await res.text()}`);
}
