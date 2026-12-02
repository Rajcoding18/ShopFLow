export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  console.error(error);

  const statusCode = Number(error.statusCode) || 500;

  return res.status(statusCode).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "An unexpected error occurred"
        : error.message || "Internal server error",
  });
}