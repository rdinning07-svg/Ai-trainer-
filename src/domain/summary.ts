import { prisma } from "../db.js";

/** Start of the day `daysAgo` days before now, in UTC. */
function startOfDayUtc(daysAgo = 0): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d;
}

export type Summary = {
  period: "today" | "week";
  since: Date;
  workoutCount: number;
  workoutTitles: string[];
  totalCalories: number;
  totalProteinG: number;
  foodCount: number;
  avgMood: number | null;
  moodCount: number;
};

/**
 * Aggregate a user's activity for a period. Powers both the `get_summary` tool
 * and the daily motivation nudge.
 */
export async function getSummary(
  userId: string,
  period: "today" | "week",
): Promise<Summary> {
  const since = period === "today" ? startOfDayUtc(0) : startOfDayUtc(6);

  const [workouts, foods, moods] = await Promise.all([
    prisma.workout.findMany({
      where: { userId, performedAt: { gte: since } },
      select: { title: true, type: true },
      orderBy: { performedAt: "desc" },
    }),
    prisma.foodLog.findMany({
      where: { userId, eatenAt: { gte: since } },
      select: { calories: true, proteinG: true },
    }),
    prisma.moodEntry.findMany({
      where: { userId, recordedAt: { gte: since } },
      select: { score: true },
    }),
  ]);

  const totalCalories = foods.reduce((sum, f) => sum + (f.calories ?? 0), 0);
  const totalProteinG = foods.reduce((sum, f) => sum + (f.proteinG ?? 0), 0);
  const moodScores = moods.map((m) => m.score).filter((s): s is number => s != null);
  const avgMood =
    moodScores.length > 0
      ? Math.round((moodScores.reduce((a, b) => a + b, 0) / moodScores.length) * 10) / 10
      : null;

  return {
    period,
    since,
    workoutCount: workouts.length,
    workoutTitles: workouts.map((w) => w.title ?? w.type),
    totalCalories,
    totalProteinG: Math.round(totalProteinG),
    foodCount: foods.length,
    avgMood,
    moodCount: moodScores.length,
  };
}
