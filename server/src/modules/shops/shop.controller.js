import mongoose from "mongoose";
import Shop from "./shop.model.js";
import ShopMembership from "./membership.model.js";

export async function createShop(req, res, next) {
  const session = await mongoose.startSession();

  try {
    const { name, category, phone, address } = req.validatedBody;

    let createdShop;

    await session.withTransaction(async () => {
      const [shop] = await Shop.create(
        [
          {
            name,
            category,
            phone: phone || "",
            address: address || "",
            createdBy: req.user._id,
          },
        ],
        { session }
      );

      await ShopMembership.create(
        [
          {
            userId: req.user._id,
            shopId: shop._id,
            role: "owner",
            status: "active",
          },
        ],
        { session }
      );

      createdShop = shop;
    });

    return res.status(201).json({
      success: true,
      message: "Shop created successfully",
      shop: {
        id: createdShop._id,
        name: createdShop.name,
        category: createdShop.category,
        phone: createdShop.phone,
        address: createdShop.address,
        role: "owner",
      },
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function getMyShops(req, res, next) {
  try {
    const memberships = await ShopMembership.find({
      userId: req.user._id,
      status: "active",
    }).populate("shopId");

    const shops = memberships
      .filter((membership) => membership.shopId)
      .map((membership) => ({
        id: membership.shopId._id,
        name: membership.shopId.name,
        category: membership.shopId.category,
        phone: membership.shopId.phone,
        address: membership.shopId.address,
        role: membership.role,
      }));

    return res.json({
      success: true,
      shops,
    });
  } catch (error) {
    next(error);
  }
}
export async function getShopDetails(req, res, next) {
  try {
    const shop = await Shop.findById(req.shopId);

    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "Shop not found",
      });
    }

    return res.json({
      success: true,
      shop: {
        id: shop._id,
        name: shop.name,
        category: shop.category,
        phone: shop.phone,
        address: shop.address,
        createdBy: shop.createdBy,
        role: req.shopMembership.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateShop(req, res, next) {
  try {
    const shop = await Shop.findByIdAndUpdate(
      req.shopId,
      { $set: req.validatedBody },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "Shop not found",
      });
    }

    return res.json({
      success: true,
      message: "Shop updated successfully",
      shop: {
        id: shop._id,
        name: shop.name,
        category: shop.category,
        phone: shop.phone,
        address: shop.address,
        role: req.shopMembership.role,
      },
    });
  } catch (error) {
    next(error);
  }
}