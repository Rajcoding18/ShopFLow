import {
  getShopSettings,
  updateShopSettings,
} from "./settings.service.js";

export async function readSettings(req, res) {
  const settings = await getShopSettings(req.params.shopId);

  res.json({
    success: true,
    data: settings,
  });
}

export async function saveSettings(req, res) {
  const settings = await updateShopSettings(
    req.params.shopId,
    req.body,
    req.user._id
  );

  res.json({
    success: true,
    message: "Shop settings updated successfully",
    data: settings,
  });
}