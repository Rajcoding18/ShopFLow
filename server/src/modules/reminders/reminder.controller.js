import mongoose from "mongoose";
import ReminderSettings from "./reminder-settings.model.js";
import Reminder from "./reminder.model.js";

export async function getReminderSettings(req, res, next) {
  try {
    const settings = await ReminderSettings.findOne({
      shopId: req.params.shopId,
    });

    res.json({
      settings: settings || {
        enabled: false,
        beforeDueDays: [3, 2, 1],
        overdueEnabled: false,
        overdueEveryDays: 3,
        templateName: "payment_reminder",
        languageCode: "en_US",
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateReminderSettings(req, res, next) {
  try {
    const {
      enabled,
      beforeDueDays,
      overdueEnabled,
      overdueEveryDays,
      templateName,
      languageCode,
    } = req.body;

    if (
      typeof enabled !== "boolean" ||
      typeof overdueEnabled !== "boolean" ||
      !Array.isArray(beforeDueDays) ||
      !beforeDueDays.every(
        (day) => Number.isInteger(day) && day >= 1 && day <= 30
      ) ||
      new Set(beforeDueDays).size !== beforeDueDays.length ||
      !Number.isInteger(overdueEveryDays) ||
      overdueEveryDays < 1 ||
      overdueEveryDays > 30 ||
      typeof templateName !== "string" ||
      !/^[a-z0-9_]{1,100}$/.test(templateName) ||
      typeof languageCode !== "string" ||
      !/^[a-z]{2,3}_[A-Z]{2}$/.test(languageCode)
    ) {
      return res.status(400).json({
        message: "Invalid reminder settings.",
      });
    }

    const settings = await ReminderSettings.findOneAndUpdate(
      { shopId: req.params.shopId },
      {
        $set: {
          enabled,
          beforeDueDays,
          overdueEnabled,
          overdueEveryDays,
          templateName,
          languageCode,
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    res.json({
      message: "Reminder settings saved.",
      settings,
    });
  } catch (error) {
    next(error);
  }
}

export async function getReminderHistory(req, res, next) {
  try {
    const query = { shopId: req.params.shopId };

    if (req.query.status) {
      const allowed = [
        "queued",
        "processing",
        "sent",
        "cancelled",
        "failed",
      ];

      if (!allowed.includes(req.query.status)) {
        return res.status(400).json({
          message: "Invalid reminder status.",
        });
      }

      query.status = req.query.status;
    }

    if (req.query.saleId) {
      if (!mongoose.isValidObjectId(req.query.saleId)) {
        return res.status(400).json({
          message: "Invalid sale ID.",
        });
      }

      query.saleId = req.query.saleId;
    }

    const reminders = await Reminder.find(query)
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ reminders });
  } catch (error) {
    next(error);
  }
}
