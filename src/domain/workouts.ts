import { prisma } from "../db.js";

export type ExerciseInput = {
  name: string;
  sets?: {
    reps?: number;
    weightKg?: number;
    distanceKm?: number;
    durationSec?: number;
    rpe?: number;
  }[];
};

export type WorkoutInput = {
  title?: string;
  type?: string; // strength | cardio | mobility | other
  durationMin?: number;
  notes?: string;
  performedAt?: Date;
  exercises?: ExerciseInput[];
};

/** Persist a workout with its exercises and sets in one transaction. */
export async function logWorkout(userId: string, input: WorkoutInput) {
  return prisma.workout.create({
    data: {
      userId,
      title: input.title ?? null,
      type: input.type ?? "strength",
      durationMin: input.durationMin ?? null,
      notes: input.notes ?? null,
      performedAt: input.performedAt ?? new Date(),
      exercises: {
        create: (input.exercises ?? []).map((ex, exIndex) => ({
          name: ex.name,
          order: exIndex,
          sets: {
            create: (ex.sets ?? []).map((s, setIndex) => ({
              order: setIndex,
              reps: s.reps ?? null,
              weightKg: s.weightKg ?? null,
              distanceKm: s.distanceKm ?? null,
              durationSec: s.durationSec ?? null,
              rpe: s.rpe ?? null,
            })),
          },
        })),
      },
    },
    include: { exercises: { include: { sets: true } } },
  });
}
