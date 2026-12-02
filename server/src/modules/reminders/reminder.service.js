
import mongoose from "mongoose";

import Sale from "../sales/sale.model.js";
import Payment from "../sales/payment.model.js";
import Customer from "../customers/customer.model.js";
import Reminder from "./reminder.model.js";
import ReminderSettings from "./reminder-settings.model.js";
import { sendWhatsAppTemplate } from "../whatsapp/whatsapp.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const money = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

function startOfUtcDay(date) {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ));
}

async function getPaidAmount(sale, session) {
  const result = await Payment.aggregate([
    {
      $match: {
        shopId: new mongoose.Types.ObjectId(String(sale.shopId)),
        saleId: new mongoose.Types.ObjectId(String(sale._id)),
      },
    },
    {
      $group: {
        _id: null,
        amount: { $sum: "$amount" },
      },
    },
  ]).session(session || null);

  return money(result[0]?.amount || 0);
}

async function hasOutstandingBalance(sale) {
  const paid = await getPaidAmount(sale);
  return money(sale.total - paid) > 0;
}

function buildDedupeKey(sale, reminderType, dateKey) {
  return [
    String(sale._id),
    reminderType,
    new Date(sale.dueDate).toISOString(),
    dateKey,
  ].join(":");
}

async function queueReminder({
  sale,
  settings,
  reminderType,
  scheduledAt,
  dateKey,
}) {
  const dedupeKey = buildDedupeKey(
    sale,
    reminderType,
    dateKey
  );

  try {
    await Reminder.updateOne(
      { shopId: sale.shopId, dedupeKey },
      {
        $setOnInsert: {
          shopId: sale.shopId,
          saleId: sale._id,
          customerId: sale.customerId,
          reminderType,
          dueDateSnapshot: sale.dueDate,
          scheduledAt,
          dedupeKey,
          status: "queued",
          attemptCount: 0,
        },
      },
      { upsert: true }
    );
  } catch (error) {
    // Another worker may have created the same reminder.
    if (error.code !== 11000) throw error;
  }
}

export async function scheduleEligibleReminders(now = new Date()) {
  const settingsList = await ReminderSettings.find({
    enabled: true,
  });

  const today = startOfUtcDay(now);

  for (const settings of settingsList) {
    const sales = await Sale.find({
      shopId: settings.shopId,
      status: "completed",
      customerId: { $ne: null },
      dueDate: { $ne: null },
    });

    for (const sale of sales) {
      if (!(await hasOutstandingBalance(sale))) continue;

      const dueDay = startOfUtcDay(sale.dueDate);
      const daysUntilDue = Math.round(
        (dueDay.getTime() - today.getTime()) / DAY_MS
      );

      if (daysUntilDue > 0 &&
          settings.beforeDueDays.includes(daysUntilDue)) {
        await queueReminder({
          sale,
          settings,
          reminderType: "before_due",
          scheduledAt: now,
          dateKey: `before-${daysUntilDue}`,
        });
      }

      if (daysUntilDue <= 0 && settings.overdueEnabled) {
        const daysOverdue = Math.floor(
          (today.getTime() - dueDay.getTime()) / DAY_MS
        );

        if (daysOverdue % settings.overdueEveryDays === 0) {
          const dateKey = `overdue-${today.toISOString().slice(0, 10)}`;

          await queueReminder({
            sale,
            settings,
            reminderType: "overdue",
            scheduledAt: now,
            dateKey,
          });
        }
      }
    }
  }
}

export async function processQueuedReminders(now = new Date()) {
  // Process a small batch per worker cycle.
  for (let i = 0; i < 20; i++) {
    const reminder = await Reminder.findOneAndUpdate(
      {
        status: "queued",
        scheduledAt: { $lte: now },
      },
      {
        $set: {
          status: "processing",
          lockedAt: now,
        },
        $inc: { attemptCount: 1 },
      },
      {
        new: true,
        sort: { scheduledAt: 1 },
      }
    );

    if (!reminder) break;

    try {
      const sale = await Sale.findOne({
        _id: reminder.saleId,
        shopId: reminder.shopId,
        status: "completed",
      });

      const customer = await Customer.findOne({
        _id: reminder.customerId,
        shopId: reminder.shopId,
        isActive: true,
        whatsappConsent: true,
        whatsappOptOut: false,
      });

      const settings = await ReminderSettings.findOne({
        shopId: reminder.shopId,
        enabled: true,
      });

      // Recheck the due date and balance immediately before sending.
      if (
        !sale ||
        !customer ||
        !settings ||
        !sale.dueDate ||
        new Date(sale.dueDate).getTime() !==
          new Date(reminder.dueDateSnapshot).getTime() ||
        !(await hasOutstandingBalance(sale))
      ) {
        reminder.status = "cancelled";
        reminder.lastError = "Sale, due date, consent, or balance is no longer eligible.";
        await reminder.save();
        continue;
      }

      if (
        reminder.reminderType === "before_due" &&
        (!settings.beforeDueDays.includes(
          Math.round(
            (startOfUtcDay(sale.dueDate).getTime() -
              startOfUtcDay(now).getTime()) / DAY_MS
          )
        ))
      ) {
        reminder.status = "cancelled";
        await reminder.save();
        continue;
      }

      if (
        reminder.reminderType === "overdue" &&
        !settings.overdueEnabled
      ) {
        reminder.status = "cancelled";
        await reminder.save();
        continue;
      }

      await sendWhatsAppTemplate({
        shopId: reminder.shopId,
        userId: sale.createdBy,
        customerId: customer._id,
        saleId: sale._id,
        messageType:
          reminder.reminderType === "overdue"
            ? "overdue_reminder"
            : "payment_reminder",
        templateName: settings.templateName,
        languageCode: settings.languageCode,
      });

      reminder.status = "sent";
      reminder.sentAt = new Date();
      reminder.lastError = "";
      await reminder.save();
    } catch (error) {
      reminder.lastError = error.message || "Reminder sending failed.";

      // Retry a limited number of times with a delay.
      if (reminder.attemptCount < 3) {
        reminder.status = "queued";
        reminder.scheduledAt = new Date(
          Date.now() + reminder.attemptCount * 5 * 60 * 1000
        );
      } else {
        reminder.status = "failed";
      }

      await reminder.save();
    }
  }
}

export async function runReminderCycle() {
  await scheduleEligibleReminders();
  await processQueuedReminders();
}
