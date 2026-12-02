import {
  sendWhatsAppSchema,
} from "./whatsapp.validation.js";

import {
  sendWhatsAppTemplate,
  getWhatsAppHistory,
} from "./whatsapp.service.js";

export async function sendWhatsApp(req, res, next) {
  try {
    const parsed = sendWhatsAppSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid WhatsApp message details.",
        errors: parsed.error.issues,
      });
    }

    const message = await sendWhatsAppTemplate({
      shopId: req.params.shopId,
      userId: req.user._id,
      ...parsed.data,
    });

    res.status(202).json({
      message: "WhatsApp message accepted by the provider.",
      data: message,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMessages(req, res, next) {
  try {
    const messages = await getWhatsAppHistory(req.params.shopId, {
      customerId: req.query.customerId,
      status: req.query.status,
    });

    res.json({ messages });
  } catch (error) {
    next(error);
  }
}
