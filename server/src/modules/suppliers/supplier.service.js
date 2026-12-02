import mongoose from "mongoose";
import Supplier from "./supplier.model.js";

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function createSupplier(shopId, userId, data) {
  return Supplier.create({
    shopId,
    createdBy: userId,
    ...data,
  });
}

export async function listSuppliers(shopId, search = "") {
  const filter = { shopId };

  if (search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { phone: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
    ];
  }

  return Supplier.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
}

export async function getSupplier(shopId, supplierId) {
  if (!mongoose.isValidObjectId(supplierId)) {
    throw httpError("Invalid supplier ID");
  }

  const supplier = await Supplier.findOne({
    _id: supplierId,
    shopId,
  }).lean();

  if (!supplier) throw httpError("Supplier not found", 404);

  return supplier;
}

export async function updateSupplier(shopId, supplierId, data) {
  if (!mongoose.isValidObjectId(supplierId)) {
    throw httpError("Invalid supplier ID");
  }

  const supplier = await Supplier.findOneAndUpdate(
    { _id: supplierId, shopId },
    { $set: data },
    { new: true, runValidators: true }
  );

  if (!supplier) throw httpError("Supplier not found", 404);

  return supplier;
}