import mongoose from "mongoose";
import Customer from "../customers/customer.model.js";
import Sale from "../sales/sale.model.js";
import WhatsAppMessage from "./message.model.js";

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getInternationalPhone(phone) {
  // Require a number in international format, e.g. +919876543210.
  const value = String(phone || "").trim();

  if (!/^\+[1-9]\d{7,14}$/.test(value)) {
    throw httpError(
      "Customer phone must be in international format, e.g. +919876543210.",
      400
    );
  }

  return value.slice(1);
}

export async function sendWhatsAppTemplate({
  shopId,
  userId,
  customerId,
  saleId,
  messageType,
  templateName,
  languageCode,
}) {
  if (!mongoose.isValidObjectId(shopId) ||
      !mongoose.isValidObjectId(customerId)) {
    throw httpError("Invalid shop or customer ID.", 400);
  }

  const customer = await Customer.findOne({
    _id: customerId,
    shopId,
    isActive: true,
  });

  if (!customer) {
    throw httpError("Customer not found in this shop.", 404);
  }

  if (!customer.whatsappConsent || customer.whatsappOptOut) {
    throw httpError(
      "The customer has not consented to WhatsApp messages or has opted out.",
      403
    );
  }

  const recipient = getInternationalPhone(customer.phone);

  if (saleId) {
    if (!mongoose.isValidObjectId(saleId)) {
      throw httpError("Invalid sale ID.", 400);
    }

    const sale = await Sale.findOne({ _id: saleId, shopId });

    if (!sale) {
      throw httpError("Sale not found in this shop.", 404);
    }

    if (
      sale.customerId &&
      String(sale.customerId) !== String(customer._id)
    ) {
      throw httpError(
        "This sale does not belong to the selected customer.",
        400
      );
    }
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const version = process.env.WHATSAPP_API_VERSION;

  if (!token || !phoneNumberId || !version) {
    throw httpError(
      "WhatsApp integration is not configured on the server.",
      503
    );
  }

  if (!/^v\d+\.\d+$/.test(version)) {
    throw httpError(
      "Configure WHATSAPP_API_VERSION using Meta's supported version format.",
      500
    );
  }

  const message = await WhatsAppMessage.create({
    shopId,
    customerId,
    saleId: saleId || null,
    messageType,
    recipient,
    templateName,
    languageCode,
    status: "queued",
    attemptCount: 1,
    createdBy: userId,
  });

  try {
    const response = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "template",
          template: {
            name: templateName,
            language: { code: languageCode },
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      message.status = "failed";
      message.lastError =
        result?.error?.message || "WhatsApp provider rejected the request.";
      await message.save();

      throw httpError(
        "WhatsApp provider failed to accept the message.",
        502
      );
    }

    message.status = "sent";
    message.providerMessageId = result?.messages?.[0]?.id || null;
    message.sentAt = new Date();
    await message.save();

    return message;
  } catch (error) {
    if (message.status === "queued") {
      message.status = "failed";
      message.lastError = "Unable to contact the WhatsApp provider.";
      await message.save();
    }

    throw error.statusCode
      ? error
      : httpError("WhatsApp request failed. Check server connectivity.", 502);
  }
}

export async function getWhatsAppHistory(shopId, filters = {}) {
  const query = { shopId };

  if (filters.customerId) query.customerId = filters.customerId;
  if (filters.status) query.status = filters.status;

  return WhatsAppMessage.find(query)
    .populate("customerId", "customerCode name phone")
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .limit(100);
}
