import User from "../modules/auth/user.model.js";

export async function requirePlatformAdmin(req, res, next) {
  try {
    const userId =
      req.user?.userId || req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await User.findById(userId).select("isPlatformAdmin");

    if (!user || user.isPlatformAdmin !== true) {
      return res.status(403).json({
        success: false,
        message: "Platform administrator access required",
      });
    }

    req.platformAdmin = user;
    next();
  } catch (error) {
    next(error);
  }
}