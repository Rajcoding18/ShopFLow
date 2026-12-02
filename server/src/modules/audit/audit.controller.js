import { listAuditLogs } from "./audit.service.js";

export async function getAuditLogs(req, res) {
  const result = await listAuditLogs(req.params.shopId, {
    page: req.query.page,
    limit: req.query.limit,
  });

  res.json({
    success: true,
    data: result.logs,
    pagination: result.pagination,
  });
}