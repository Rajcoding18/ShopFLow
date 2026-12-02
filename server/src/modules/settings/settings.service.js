import ShopSettings from "./shop-settings.model.js";

const defaultSettings = {
  businessName: "",
  phone: "",
  email: "",
  address: "",
  gstNumber: "",
  currency: "INR",
  timezone: "Asia/Kolkata",
  invoicePrefix: "INV",
  defaultLowStockThreshold: 5,
  invoiceNotes: "Thank you for your business!",
};

export async function getShopSettings(shopId) {
  let settings = await ShopSettings.findOne({ shopId }).lean();

  if (!settings) {
    settings = await ShopSettings.create({
      shopId,
      ...defaultSettings,
    });

    settings = settings.toObject();
  }

  return settings;
}

export async function updateShopSettings(shopId, changes, userId) {
  const settings = await ShopSettings.findOneAndUpdate(
    { shopId },
    {
      $set: {
        ...changes,
        updatedBy: userId,
      },
      $setOnInsert: {
        shopId,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return settings;
}