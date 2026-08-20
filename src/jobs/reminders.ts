import Anthropic from "@anthropic-ai/sdk";
import type { User } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { dueReminders, markReminderSent } from "../domain/reminders.js";
import { getSummary } from "../domain/summary.js";
import { sendMessage } from "../telegram/client.js";

const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });

/**
 * Runs the reminder pass:
 *   1. Deliver any due one-off reminders the user asked for.
 *   2. Send a daily motivation nudge to users whose configured local hour has
 *      arrived and who haven't already been nudged today.
 * Safe to call repeatedly (e.g. hourly) — it won't double-send.
 */
export async function runDueReminders(): Promise<{ oneOff: number; nudges: number }> {
  const oneOff = await deliverOneOffReminders();
  const nudges = await deliverDailyNudges();
  return { oneOff, nudges };
}

async function deliverOneOffReminders(): Promise<number> {
  const due = await dueReminders();
  let sent = 0;
  for (const reminder of due) {
    try {
      await sendMessage(Number(reminder.user.telegramId), `⏰ ${reminder.message}`);
      await markReminderSent(reminder.id);
      sent++;
    } catch (err) {
      console.error(`[reminders] failed to send reminder ${reminder.id}:`, err);
    }
  }
  return sent;
}

async function deliverDailyNudges(): Promise<number> {
  const candidates = await prisma.user.findMany({
    where: { reminderEnabled: true, reminderHour: { not: null } },
  });

  let sent = 0;
  for (const user of candidates) {
    if (!shouldNudge(user)) continue;
    try {
      const message = await composeNudge(user);
      await sendMessage(Number(user.telegramId), message);
      await prisma.user.update({ where: { id: user.id }, data: { lastNudgeAt: new Date() } });
      sent++;
    } catch (err) {
      console.error(`[reminders] failed to nudge user ${user.id}:`, err);
    }
  }
  return sent;
}

/** True if it's the user's local nudge hour and we haven't nudged them today. */
function shouldNudge(user: User): boolean {
  if (user.reminderHour == null) return false;
  const localHour = hourInZone(new Date(), user.timezone);
  if (localHour !== user.reminderHour) return false;
  if (!user.lastNudgeAt) return true;
  return dayKey(user.lastNudgeAt, user.timezone) !== dayKey(new Date(), user.timezone);
}

/** Ask Claude for a short, personalised nudge grounded in the week's activity. */
async function composeNudge(user: User): Promise<string> {
  const summary = await getSummary(user.id, "week");
  const response = await anthropic.messages.create({
    model: config.anthropic.model,
    max_tokens: 200,
    system:
      "You are an upbeat personal trainer sending a short daily check-in over " +
      "Telegram. One or two sentences, warm and motivating, at most one emoji. " +
      "Reference the user's recent activity when relevant, and nudge them to " +
      "train, eat well, or check in today. No greetings like 'Dear'.",
    messages: [
      {
        role: "user",
        content:
          `User: ${user.firstName ?? "there"}. Goal: ${user.goal ?? "general fitness"}.\n` +
          `Past 7 days — workouts: ${summary.workoutCount}, meals logged: ${summary.foodCount}, ` +
          `avg mood: ${summary.avgMood ?? "n/a"}.\n` +
          "Write today's nudge.",
      },
    ],
  });
  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  return text || "Time to move today — even 20 minutes counts. 💪";
}

function hourInZone(date: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "numeric",
    hour12: false,
  }).format(date);
  return parseInt(h, 10) % 24;
}

function dayKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// Allow running directly: `npm run send-reminders`.
const isMain = process.argv[1]?.endsWith("reminders.ts") || process.argv[1]?.endsWith("reminders.js");
if (isMain) {
  runDueReminders()
    .then((r) => {
      console.log(`Reminders sent — one-off: ${r.oneOff}, nudges: ${r.nudges}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
