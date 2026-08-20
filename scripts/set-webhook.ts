import { config } from "../src/config.js";
import { setWebhook } from "../src/telegram/client.js";

/**
 * Registers this server's webhook with Telegram. Run once after deploying (and
 * again whenever PUBLIC_URL changes):
 *
 *   npm run set-webhook
 *
 * Requires PUBLIC_URL (your https base URL) and TELEGRAM_WEBHOOK_SECRET.
 */
async function main() {
  if (!config.server.publicUrl) {
    throw new Error("PUBLIC_URL is not set — cannot register the webhook.");
  }
  const url = `${config.server.publicUrl.replace(/\/$/, "")}/telegram/webhook`;
  await setWebhook(url, config.telegram.webhookSecret);
  console.log(`✅ Webhook registered: ${url}`);
}

main().catch((err) => {
  console.error("❌ Failed to set webhook:", err.message);
  process.exit(1);
});
