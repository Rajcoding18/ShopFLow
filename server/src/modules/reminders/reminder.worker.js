
import cron from "node-cron";
import { runReminderCycle } from "./reminder.service.js";

let running = false;

async function runSafely() {
  if (running) return;

  running = true;

  try {
    await runReminderCycle();
    console.log("[Reminders] Cycle completed.");
  } catch (error) {
    console.error("[Reminders] Cycle failed:", error.message);
  } finally {
    running = false;
  }
}

export function startReminderWorker() {
  // Run once at startup and then every 15 minutes.
  cron.schedule("*/15 * * * *", runSafely, {
    timezone: "UTC",
  });

  void runSafely();

  console.log("[Reminders] Worker scheduled.");
}
