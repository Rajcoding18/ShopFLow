
import cron from "node-cron";
import { runReminderCycle } from "./reminder.service.js";

let isRunning = false;

export function startReminderScheduler() {
  // Run every minute.
  cron.schedule("* * * * *", async () => {
    // Avoid overlapping cycles in this process.
    if (isRunning) return;

    isRunning = true;

    try {
      await runReminderCycle();
    } catch (error) {
      console.error("[Reminder Scheduler] Cycle failed:", error);
    } finally {
      isRunning = false;
    }
  });

  console.log("[Reminder Scheduler] Started; checking every minute.");
}
