import express from "express";
import { config } from "./config.js";
import { handleUpdate } from "./telegram/webhook.js";
import { runDueReminders } from "./jobs/reminders.js";

const app = express();
app.use(express.json());

// Health check.
app.get("/", (_req, res) => {
  res.json({ ok: true, service: "personal-trainer-agent" });
});

/**
 * Telegram webhook. Telegram echoes our secret in this header on every call;
 * reject anything that doesn't match so the endpoint can't be spoofed.
 * We respond 200 immediately and process asynchronously — Telegram retries on
 * non-200, and the agent can take a few seconds to think.
 */
app.post("/telegram/webhook", (req, res) => {
  const secret = req.header("X-Telegram-Bot-Api-Secret-Token");
  if (secret !== config.telegram.webhookSecret) {
    res.status(401).send("unauthorized");
    return;
  }
  res.status(200).send("ok");
  handleUpdate(req.body).catch((err) => console.error("[webhook] unhandled:", err));
});

/**
 * Reminder cron endpoint. A scheduler (Vercel Cron, GitHub Actions,
 * cron-job.org, …) hits this on a schedule with the CRON_SECRET bearer token.
 * Sends any due one-off reminders plus daily motivation nudges.
 */
app.post("/jobs/reminders", async (req, res) => {
  if (req.header("authorization") !== `Bearer ${config.cronSecret}`) {
    res.status(401).send("unauthorized");
    return;
  }
  try {
    const result = await runDueReminders();
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error("[reminders] failed:", err);
    res.status(500).json({ ok: false });
  }
});

app.listen(config.server.port, () => {
  console.log(`personal-trainer-agent listening on :${config.server.port}`);
});
