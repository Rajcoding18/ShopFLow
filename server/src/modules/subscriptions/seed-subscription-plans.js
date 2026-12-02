
import mongoose from "mongoose";
import dotenv from "dotenv";
import { seedSubscriptionPlans } from "./subscriptionplans.js";

dotenv.config();

async function main() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected.");

    await seedSubscriptionPlans();

    console.log("All subscription plans are ready.");
  } catch (error) {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
