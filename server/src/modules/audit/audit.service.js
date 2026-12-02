import AuditLog from "./audit-log.model.js";

export async function writeAuditLog({
  shopId,
  actorId,
  action,
  entityType,
  entityId = null,
  details = {},
  ipAddress = "",
  session = null,
}) {
  const [log] = await AuditLog.create(
    [
      {
        shopId,
        actorId,
        action,
        entityType,
        entityId,
        details,
        ipAddress,
      },
    ],
    session ? { session } : {}
  );

  return log;
}

export async function listAuditLogs(shopId, { page = 1, limit = 25 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));

  const filter = { shopId };

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
}