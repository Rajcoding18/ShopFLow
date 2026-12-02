
import mongoose from "mongoose";

const reminderSettingsSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      unique: true,
    },

    enabled: { type: Boolean, default: false },

    // Days before the due date.
    beforeDueDays: {
      type: [Number],
      default: [3, 2, 1],
      validate: {
        validator: (days) =>
          days.every(
            (day) =>
              Number.isInteger(day) &&
              day >= 1 &&
              day <= 30
          ) && new Set(days).size === days.length,
        message: "Reminder days must be unique integers from 1 to 30.",
      },
    },

    overdueEnabled: { type: Boolean, default: false },

    // Send overdue reminders every N days.
    overdueEveryDays: {
      type: Number,
      default: 3,
      min: 1,
      max: 30,
    },

    templateName: {
      type: String,
      default: "payment_reminder",
      match: /^[a-z0-9_]+$/,
    },

    languageCode: {
      type: String,
      default: "en",
    },
  },
  { timestamps: true }
);

const ReminderSettings = mongoose.model(
  "ReminderSettings",
  reminderSettingsSchema
);

export default ReminderSettings;
