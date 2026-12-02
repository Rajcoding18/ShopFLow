import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/database.js";
import { startReminderScheduler } from "./modules/reminders/reminder.scheduler.js";

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error(
        "JWT_SECRET must be configured with at least 32 characters"
      );
    }

    await connectDB();

    app.listen(PORT, () => {
      console.log(`ShopFlow server running at http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);

      startReminderScheduler();
    });
  } catch (error) {
    console.error("Failed to start ShopFlow:", error.message);
    process.exit(1);
  }
}

startServer();