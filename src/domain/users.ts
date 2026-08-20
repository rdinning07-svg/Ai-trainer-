import { prisma } from "../db.js";
import type { User } from "@prisma/client";

/** Find the user for a Telegram id, creating them on first contact. */
export async function getOrCreateUser(params: {
  telegramId: number;
  firstName?: string;
  username?: string;
}): Promise<User> {
  const telegramId = BigInt(params.telegramId);
  const existing = await prisma.user.findUnique({ where: { telegramId } });
  if (existing) return existing;
  return prisma.user.create({
    data: {
      telegramId,
      firstName: params.firstName ?? null,
      username: params.username ?? null,
    },
  });
}

/** Update coaching profile fields. Only provided fields are changed. */
export async function updateProfile(
  userId: string,
  fields: {
    goal?: string;
    weightKg?: number;
    heightCm?: number;
    dailyCalorieTarget?: number;
    timezone?: string;
    reminderHour?: number;
    reminderEnabled?: boolean;
  },
): Promise<User> {
  return prisma.user.update({ where: { id: userId }, data: fields });
}
