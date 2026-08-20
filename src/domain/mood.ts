import { prisma } from "../db.js";

export type MoodInput = {
  text: string;
  score?: number; // 1–10
  tags?: string[];
  recordedAt?: Date;
};

/** Save a mood / diary entry (often a transcribed voice note). */
export async function logMood(userId: string, input: MoodInput) {
  return prisma.moodEntry.create({
    data: {
      userId,
      text: input.text,
      score: input.score ?? null,
      tags: input.tags ?? [],
      recordedAt: input.recordedAt ?? new Date(),
    },
  });
}
