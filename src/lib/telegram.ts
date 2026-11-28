// src/lib/telegram.ts
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
}

export async function sendTelegramNotification(message: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error("Telegram env vars missing");
    return;
  }

  try {
    const res = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            parse_mode: "HTML",
          }),
          signal: AbortSignal.timeout(5000), // don't hang the form if Telegram is slow
        },
    );

    if (!res.ok) {
      const err = await res.text();
      console.error("Telegram send failed:", res.status, err);
    }
  } catch (err) {
    console.error("Telegram send error:", err);
  }
}
