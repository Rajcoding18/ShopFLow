import {
  createSupplier,
  listSuppliers,
  getSupplier,
  updateSupplier,
} from "./supplier.service.js";

import {
  createSupplierSchema,
  updateSupplierSchema,
} from "./supplier.validation.js";

function validate(schema, data) {
  const result = schema.safeParse(data);

  if (!result.success) {
    const error = new Error("Invalid supplier data");
    error.statusCode = 400;
    error.details = result.error.flatten();
    throw error;
  }

  return result.data;
}

function getUserId(req) {
  return req.user?.userId || req.user?.id || req.user?._id;
}

export async function addSupplier(req, res, next) {
  try {
    const data = validate(createSupplierSchema, req.body);

    const supplier = await createSupplier(
      req.params.shopId,
      getUserId(req),
      data
    );

    res.status(201).json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
}

export async function getSuppliers(req, res, next) {
  try {
    const suppliers = await listSuppliers(
      req.params.shopId,
      String(req.query.search || "")
    );

    res.json({
      success: true,
      count: suppliers.length,
      data: suppliers,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSupplierById(req, res, next) {
  try {
    const supplier = await getSupplier(
      req.params.shopId,
      req.params.supplierId
    );

    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
}

export async function editSupplier(req, res, next) {
  try {
    const data = validate(updateSupplierSchema, req.body);

    const supplier = await updateSupplier(
      req.params.shopId,
      req.params.supplierId,
      data
    );

    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
}