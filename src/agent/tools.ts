import type Anthropic from "@anthropic-ai/sdk";
import type { User } from "@prisma/client";
import { logWorkout } from "../domain/workouts.js";
import { logFood } from "../domain/food.js";
import { logMood } from "../domain/mood.js";
import { createReminder } from "../domain/reminders.js";
import { getSummary } from "../domain/summary.js";
import { updateProfile } from "../domain/users.js";

/**
 * The tools the agent can call. Schemas are deliberately generous — the model
 * fills in what it can infer (e.g. calorie estimates) and omits the rest.
 */
export const TOOLS: Anthropic.Tool[] = [
  {
    name: "log_workout",
    description:
      "Record a completed workout with its exercises and sets. Use for anything the user says they trained.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short name, e.g. 'Push day' or 'Morning run'." },
        type: {
          type: "string",
          enum: ["strength", "cardio", "mobility", "other"],
          description: "The kind of session.",
        },
        durationMin: { type: "number", description: "Total duration in minutes, if known." },
        notes: { type: "string", description: "Any free-text notes." },
        exercises: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              sets: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    reps: { type: "number" },
                    weightKg: { type: "number" },
                    distanceKm: { type: "number" },
                    durationSec: { type: "number" },
                    rpe: { type: "number", description: "Rate of perceived exertion, 1-10." },
                  },
                },
              },
            },
            required: ["name"],
          },
        },
      },
    },
  },
  {
    name: "log_food",
    description:
      "Log a meal or food item. Estimate calories and macros yourself if the user didn't give numbers.",
    input_schema: {
      type: "object",
      properties: {
        description: { type: "string", description: "What was eaten." },
        meal: { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"] },
        calories: { type: "number", description: "Estimated kcal." },
        proteinG: { type: "number" },
        carbsG: { type: "number" },
        fatG: { type: "number" },
      },
      required: ["description"],
    },
  },
  {
    name: "log_mood",
    description:
      "Save a mood or diary entry, often from a voice note. Extract a 1-10 mood score and tags if you can.",
    input_schema: {
      type: "object",
      properties: {
        text: { type: "string", description: "The reflection/journal text." },
        score: { type: "number", description: "Mood score 1 (awful) to 10 (great)." },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["text"],
    },
  },
  {
    name: "set_reminder",
    description:
      "Schedule a one-off reminder message for the user at an absolute time. Convert any relative time (e.g. 'in 2 hours', '6pm today') to an ISO 8601 timestamp using the user's timezone and the current time from the system prompt.",
    input_schema: {
      type: "object",
      properties: {
        remindAtIso: { type: "string", description: "ISO 8601 timestamp, e.g. 2026-08-20T18:00:00+01:00" },
        message: { type: "string", description: "What to remind them about." },
      },
      required: ["remindAtIso", "message"],
    },
  },
  {
    name: "get_summary",
    description: "Get a summary of the user's workouts, food and mood for today or the past week.",
    input_schema: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["today", "week"] },
      },
      required: ["period"],
    },
  },
  {
    name: "update_profile",
    description: "Update the user's coaching profile when they share new info.",
    input_schema: {
      type: "object",
      properties: {
        goal: { type: "string" },
        weightKg: { type: "number" },
        heightCm: { type: "number" },
        dailyCalorieTarget: { type: "number" },
        timezone: { type: "string", description: "IANA timezone, e.g. Europe/London." },
        reminderHour: { type: "number", description: "Local hour 0-23 for the daily nudge." },
        reminderEnabled: { type: "boolean" },
      },
    },
  },
];

/**
 * Execute a tool the model asked for. Returns a short JSON-serialisable result
 * that is fed back to the model as a tool_result.
 */
export async function executeTool(
  user: User,
  name: string,
  input: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case "log_workout": {
      const w = await logWorkout(user.id, input as never);
      return { ok: true, workoutId: w.id, exercises: w.exercises.length };
    }
    case "log_food": {
      const f = await logFood(user.id, input as never);
      return { ok: true, foodId: f.id, calories: f.calories };
    }
    case "log_mood": {
      const m = await logMood(user.id, input as never);
      return { ok: true, moodId: m.id, score: m.score };
    }
    case "set_reminder": {
      const remindAt = new Date(String(input.remindAtIso));
      if (Number.isNaN(remindAt.getTime())) {
        return { ok: false, error: "Invalid remindAtIso timestamp." };
      }
      const r = await createReminder(user.id, remindAt, String(input.message ?? "Reminder"));
      return { ok: true, reminderId: r.id, remindAt: r.remindAt.toISOString() };
    }
    case "get_summary": {
      const period = input.period === "week" ? "week" : "today";
      return getSummary(user.id, period);
    }
    case "update_profile": {
      const updated = await updateProfile(user.id, input as never);
      return {
        ok: true,
        goal: updated.goal,
        dailyCalorieTarget: updated.dailyCalorieTarget,
        reminderHour: updated.reminderHour,
      };
    }
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}
