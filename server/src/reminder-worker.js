
import "dotenv/config";
import { connectDB } from "./config/database.js";
import { startReminderWorker } from "./modules/reminders/reminder.worker.js";

async function start() {
  await connectDB();
  startReminderWorker();
}

start().catch((error) => {
  console.error("Unable to start reminder worker:", error);
  process.exit(1);
});
