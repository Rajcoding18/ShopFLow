
import mongoose from "mongoose";
import SubscriptionPlan from "./plan.model.js";

const plans = [
  {
    name: "Starter",
    code: "STARTER",
    description: "Essential tools for small retail shops.",
    monthlyPrice: 149,
    yearlyPrice: 1499,
    limits: {
      products: 100,
      customers: 500,
      staff: 2,
    },
    features: [
      "products",
      "customers",
      "sales",
      "basic_reports",
      "whatsapp_integration",
      "payment_reminders"
    ],
    isActive: true,
    sortOrder: 1,
  },
  {
    name: "Growth",
    code: "GROWTH",
    description: "Advanced inventory and customer management for growing retailers.",
    monthlyPrice: 799,
    yearlyPrice: 7990,
    limits: {
      products: 2000,
      customers: 10000,
      staff: 10,
    },
    features: [
      "products",
      "customers",
      "sales",
      "basic_reports",
      "advanced_inventory",
      "customer_credit",
      "payment_reminders",
      "whatsapp_integration",
      "imports",
    ],
    isActive: true,
    sortOrder: 2,
  },
  {
    name: "Wholesale / Enterprise",
    code: "ENTERPRISE",
    description: "Flexible capacity for wholesalers and large retailers.",
    monthlyPrice: 1999,
    yearlyPrice: 19990,
    limits: {
      products: -1,
      customers: -1,
      staff: -1,
    },
    features: [
      "products",
      "customers",
      "sales",
      "basic_reports",
      "advanced_inventory",
      "customer_credit",
      "payment_reminders",
      "whatsapp_integration",
      "imports",
      "bulk_pricing",
      "purchase_management",
      "multiple_branches",
      "advanced_roles",
      "consolidated_reports",
    ],
    isActive: true,
    sortOrder: 3,
  },
];

export async function seedSubscriptionPlans() {
  for (const planData of plans) {
    await SubscriptionPlan.findOneAndUpdate(
      { code: planData.code },
      { $set: planData },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );
  }

  console.log("Subscription plans seeded successfully.");
}

async function runSeed() {
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new Error(
        "MongoDB is not connected. Start the database connection before seeding."
      );
    }

    await seedSubscriptionPlans();
  } catch (error) {
    console.error("Failed to seed subscription plans:", error);
    throw error;
  }
}

export default seedSubscriptionPlans;
