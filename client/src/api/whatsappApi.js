
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/whatsapp`;
}

export async function getWhatsAppMessages(shopId, params = {}) {
  const response = await api.get(path(shopId), { params });
  return unwrapList(response, ["messages", "items", "data"]);
}

export async function sendWhatsAppTemplate(shopId, messageData) {
  const response = await api.post(
    `${path(shopId)}/send`,
    messageData
  );

  return unwrapObject(response, ["message", "result", "data"]);
}
