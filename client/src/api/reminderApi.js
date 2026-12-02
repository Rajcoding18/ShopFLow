
import api from "./api";
import { unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/reminders/settings`;
}

export async function getReminderSettings(shopId) {
  const response = await api.get(path(shopId));
  return unwrapObject(response, [
    "settings",
    "reminderSettings",
    "result",
    "data",
  ]);
}

export async function updateReminderSettings(shopId, settingsData) {
  const response = await api.patch(path(shopId), settingsData);
  return unwrapObject(response, [
    "settings",
    "reminderSettings",
    "result",
    "data",
  ]);
}
