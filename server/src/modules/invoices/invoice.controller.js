
import PDFDocument from "pdfkit";
import mongoose from "mongoose";

import Invoice from "./invoice.model.js";
import Sale from "../sales/sale.model.js";
import Payment from "../sales/payment.model.js";
import Refund from "../refunds/refunds.model.js"
import SalesReturn from "../returns/sales-return.model.js";

import {
  createOrGetInvoice,
  getInvoice,
  listInvoices,
} from "./invoice.service.js";

function getUserId(req) {
  return req.user?.id || req.user?._id || req.user?.userId;
}

function sendError(next, error) {
  return next(error);
}

export async function createInvoice(req, res, next) {
  try {
    const invoice = await createOrGetInvoice(
      req.params.shopId,
      req.params.saleId,
      getUserId(req)
    );

    return res.status(201).json({
      success: true,
      message: "Invoice created or already exists",
      invoice,
    });
  } catch (error) {
    return sendError(next, error);
  }
}

export async function getInvoiceDetails(req, res, next) {
  try {
    const invoice = await getInvoice(
      req.params.shopId,
      req.params.saleId
    );

    return res.json({ success: true, invoice });
  } catch (error) {
    return sendError(next, error);
  }
}

export async function getInvoiceList(req, res, next) {
  try {
    const result = await listInvoices(req.params.shopId, {
      page: req.query.page,
      limit: req.query.limit,
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    return sendError(next, error);
  }
}


function money(value, currency = "INR") {
  const amount = Number(value) || 0;

  return `${currency} ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: true,
  }).format(amount)}`;
}


function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

async function getCurrentFinancials(shopId, saleId) {
  const sale = await Sale.findOne({
    _id: saleId,
    shopId,
  }).lean();

  if (!sale) {
    const error = new Error("Sale not found");
    error.statusCode = 404;
    throw error;
  }

  const objectSaleId = new mongoose.Types.ObjectId(saleId);
  const objectShopId = new mongoose.Types.ObjectId(shopId);

  const [paymentResult, refundResult, returnResult] =
    await Promise.all([
      Payment.aggregate([
        {
          $match: {
            shopId: objectShopId,
            saleId: objectSaleId,
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
          },
        },
      ]),
      Refund.aggregate([
        {
          $match: {
            shopId: objectShopId,
            saleId: objectSaleId,
            status: "completed",
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
          },
        },
      ]),
      SalesReturn.aggregate([
        {
          $match: {
            shopId: objectShopId,
            saleId: objectSaleId,
            status: "completed",
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$returnValue" },
          },
        },
      ]),
    ]);

  const totalPaid = paymentResult[0]?.total || 0;
  const totalRefunded = refundResult[0]?.total || 0;
  const returnedValue = returnResult[0]?.total || 0;

  const adjustedTotal = Math.max(
    0,
    (Number(sale.total) || 0) - returnedValue
  );

  const netPaid = Math.max(0, totalPaid - totalRefunded);
  const outstanding = Math.max(0, adjustedTotal - netPaid);

  return {
    sale,
    totalPaid,
    totalRefunded,
    returnedValue,
    adjustedTotal,
    netPaid,
    outstanding,
  };
}

export async function downloadInvoicePDF(req, res, next) {
  try {
    const { shopId, saleId } = req.params;

    // Create the invoice on the first PDF request if needed.
    const invoice = await createOrGetInvoice(
      shopId,
      saleId,
      getUserId(req)
    );

    const financials = await getCurrentFinancials(shopId, saleId);
    const currency = invoice.shop?.currency || "INR";

    const safeFilename = invoice.invoiceNumber.replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeFilename}.pdf"`
    );

    const doc = new PDFDocument({
      size: "A4",
      margin: 45,
      bufferPages: true,
      info: {
        Title: `Invoice ${invoice.invoiceNumber}`,
        Author: invoice.shop?.name || "ShopFlow",
        Subject: "Sales invoice",
      },
    });

    doc.on("error", next);
    doc.pipe(res);

    const left = 45;
    const right = 550;
    const pageWidth = right - left;

    // Shop details
    doc.font("Helvetica-Bold").fontSize(21);
    doc.text(invoice.shop?.name || "Retail Shop", left, 45, {
      width: 310,
    });

    doc.font("Helvetica").fontSize(9);
    const shopInfo = [
      invoice.shop?.address,
      invoice.shop?.phone ? `Phone: ${invoice.shop.phone}` : "",
      invoice.shop?.email ? `Email: ${invoice.shop.email}` : "",
      invoice.shop?.gstNumber
        ? `GSTIN: ${invoice.shop.gstNumber}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    doc.text(shopInfo || " ", left, 75, { width: 310 });

    doc.font("Helvetica-Bold").fontSize(19);
    doc.text("INVOICE", 380, 45, {
      width: 170,
      align: "right",
    });

    doc.font("Helvetica").fontSize(10);
    doc.text(`Invoice No: ${invoice.invoiceNumber}`, 350, 75, {
      width: 200,
      align: "right",
    });
    doc.text(`Date: ${formatDate(invoice.issueDate)}`, 350, 91, {
      width: 200,
      align: "right",
    });

    doc.moveTo(left, 135).lineTo(right, 135).stroke();

    // Customer details
    doc.font("Helvetica-Bold").fontSize(11);
    doc.text("Bill To", left, 150);

    doc.font("Helvetica").fontSize(10);
    doc.text(invoice.customer?.name || "Walk-in Customer", left, 168);
    if (invoice.customer?.phone) {
      doc.text(`Phone: ${invoice.customer.phone}`, left, 183);
    }
    if (invoice.customer?.address) {
      doc.text(invoice.customer.address, left, 198, {
        width: 300,
      });
    }

    const dueDate = financials.sale?.dueDate;
    doc.font("Helvetica").fontSize(9);
    doc.text(`Sale No: ${financials.sale?.saleNumber || "—"}`, 350, 168, {
      width: 200,
      align: "right",
    });
    doc.text(`Due Date: ${formatDate(dueDate)}`, 350, 183, {
      width: 200,
      align: "right",
    });

    // Items table
    let y = 230;

    const columns = {
      item: left,
      qty: 335,
      price: 385,
      amount: 475,
    };

    doc.rect(left, y, pageWidth, 23).fill("#eeeeee");
    doc.fillColor("#111111").font("Helvetica-Bold").fontSize(9);

    doc.text("Item", columns.item + 6, y + 7, { width: 270 });
    doc.text("Qty", columns.qty, y + 7, { width: 40, align: "right" });
    doc.text("Price", columns.price, y + 7, {
      width: 70,
      align: "right",
    });
    doc.text("Amount", columns.amount, y + 7, {
      width: 70,
      align: "right",
    });

    y += 23;
    doc.font("Helvetica").fontSize(9);

    for (const item of invoice.items || []) {
      const itemName = item.sku
        ? `${item.name} (${item.sku})`
        : item.name;

      const nameHeight = doc.heightOfString(itemName || "Product", {
        width: 255,
      });

      const rowHeight = Math.max(24, nameHeight + 10);

      if (y + rowHeight > 690) {
        doc.addPage();
        y = 50;
      }

      doc.fillColor("#111111");
      doc.text(itemName || "Product", columns.item + 6, y + 6, {
        width: 255,
      });
      doc.text(String(item.quantity), columns.qty, y + 6, {
        width: 40,
        align: "right",
      });
      doc.text(money(item.unitPrice, currency), columns.price, y + 6, {
        width: 70,
        align: "right",
      });
      doc.text(money(item.lineTotal, currency), columns.amount, y + 6, {
        width: 70,
        align: "right",
      });

      y += rowHeight;
      doc.moveTo(left, y).lineTo(right, y).strokeColor("#dddddd").stroke();
    }

    // Totals
    y += 18;
    if (y > 630) {
      doc.addPage();
      y = 55;
    }

    const totalLine = (label, value, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(10);
      doc.text(label, 330, y, { width: 105 });
      doc.text(money(value, currency), 435, y, {
        width: 115,
        align: "right",
      });
      y += 18;
    };

    totalLine("Subtotal", invoice.subtotal);
    totalLine("Discount", invoice.discount);
    totalLine("Tax", invoice.taxAmount);
    totalLine("Invoice Total", invoice.total, true);

    doc.moveTo(330, y).lineTo(right, y).stroke();
    y += 10;

    totalLine("Total Paid (net)", financials.netPaid);
    totalLine("Outstanding Balance", financials.outstanding, true);

    if (financials.totalRefunded > 0) {
      totalLine("Refunded", financials.totalRefunded);
    }

    if (financials.returnedValue > 0) {
      totalLine("Returned Items Value", financials.returnedValue);
    }

    if (invoice.notes) {
      y += 12;
      doc.font("Helvetica-Bold").fontSize(10).text("Notes", left, y);
      y += 15;
      doc.font("Helvetica").fontSize(9).text(invoice.notes, left, y, {
        width: pageWidth,
      });
    }

    doc.font("Helvetica").fontSize(9).fillColor("#555555");
    doc.text(
      "Thank you for your business.",
      left,
      755,
      { width: pageWidth, align: "center" }
    );

    doc.end();
  } catch (error) {
    return sendError(next, error);
  }
}
