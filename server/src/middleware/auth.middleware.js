import jwt from "jsonwebtoken";
import User from "../modules/auth/user.model.js";
import ShopMembership from "../modules/shops/membership.model.js";

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.shopflow_token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Please log in first",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired or invalid. Please log in again.",
      });
    }

    next(error);
  }
}

export function requireShopRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      const shopId = req.params?.shopId || req.body?.shopId;

      if (!shopId) {
        return res.status(400).json({
          success: false,
          message: "Shop ID is required",
        });
      }

      if (!/^[a-f\d]{24}$/i.test(shopId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid shop ID",
        });
      }

      if (!req.user?._id) {
        return res.status(401).json({
          success: false,
          message: "Please log in first",
        });
      }

      const membership = await ShopMembership.findOne({
        userId: req.user?._id,
        shopId,
        status: "active",
      });

      if (!membership) {
        return res.status(403).json({
          success: false,
          message: "You do not have access to this shop",
        });
      }

      if (
        allowedRoles.length > 0 &&
        !allowedRoles.includes(membership.role)
      ) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission for this action",
        });
      }

      req.shopMembership = membership;
      req.shopId = shopId;
      next();
    } catch (error) {
      next(error);
    }
  };
}


export function requirePlatformAdmin(req, res, next) {
  if (!req.user?.isPlatformAdmin) {
    return res.status(403).json({
      success: false,
      message: "Platform administrator access required",
    });
  }

  next();
}
