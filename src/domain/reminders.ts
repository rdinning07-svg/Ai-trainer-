import { prisma } from "../db.js";

/** Schedule a one-off reminder. `remindAt` is an absolute UTC timestamp. */
export async function createReminder(userId: string, remindAt: Date, message: string) {
  return prisma.reminder.create({
    data: { userId, remindAt, message },
  });
}

/** All unsent reminders whose time has arrived. Used by the reminder job. */
export async function dueReminders(now = new Date()) {
  return prisma.reminder.findMany({
    where: { sent: false, remindAt: { lte: now } },
    include: { user: true },
    orderBy: { remindAt: "asc" },
  });
}

export async function markReminderSent(id: string) {
  return prisma.reminder.update({ where: { id }, data: { sent: true } });
}
