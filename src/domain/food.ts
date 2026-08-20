import { prisma } from "../db.js";

export type FoodInput = {
  description: string;
  meal?: string; // breakfast | lunch | dinner | snack
  calories?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  eatenAt?: Date;
};

/** Log a meal / food item with best-effort macros. */
export async function logFood(userId: string, input: FoodInput) {
  return prisma.foodLog.create({
    data: {
      userId,
      description: input.description,
      meal: input.meal ?? null,
      calories: input.calories ?? null,
      proteinG: input.proteinG ?? null,
      carbsG: input.carbsG ?? null,
      fatG: input.fatG ?? null,
      eatenAt: input.eatenAt ?? new Date(),
    },
  });
}
