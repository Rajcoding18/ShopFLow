import mongoose from "mongoose";
import Customer from "./customer.model.js";
import { createCustomer } from "./customer.service.js";

function handleDuplicate(error, res) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Customer code already exists",
    });
  }

  return null;
}

export async function addCustomer(req, res, next) {
  try {
    const customer = await createCustomer(
      req.validatedBody,
      req.shopId,
      req.user._id
    );

    return res.status(201).json({
      success: true,
      message: "Customer created successfully",
      customer,
    });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    next(error);
  }
}

export async function listCustomers(req, res, next) {
  try {
    const filter = {
      shopId: req.shopId,
      isActive: true,
    };

    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100);
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");

      filter.$or = [
        { name: regex },
        { phone: regex },
        { customerCode: regex },
      ];
    }

    const customers = await Customer.find(filter)
      .select("-__v")
      .sort({ name: 1 })
      .limit(100);

    return res.json({
      success: true,
      count: customers.length,
      customers,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCustomer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.customerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const customer = await Customer.findOne({
      _id: req.params.customerId,
      shopId: req.shopId,
      isActive: true,
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.json({ success: true, customer });
  } catch (error) {
    next(error);
  }
}

export async function updateCustomer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.customerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const customer = await Customer.findOneAndUpdate(
      {
        _id: req.params.customerId,
        shopId: req.shopId,
        isActive: true,
      },
      { $set: req.validatedBody },
      { new: true, runValidators: true }
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.json({
      success: true,
      message: "Customer updated successfully",
      customer,
    });
  } catch (error) {
    next(error);
  }
}

export async function archiveCustomer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.customerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const customer = await Customer.findOneAndUpdate(
      {
        _id: req.params.customerId,
        shopId: req.shopId,
        isActive: true,
      },
      { $set: { isActive: false } },
      { new: true }
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Active customer not found",
      });
    }

    return res.json({
      success: true,
      message: "Customer archived successfully",
    });
  } catch (error) {
    next(error);
  }
}