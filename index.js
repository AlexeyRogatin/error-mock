const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());

// State variables
let isSuccessMode = false;
let timeoutId = null;

function resetToErrorMode() {
  isSuccessMode = false;
  timeoutId = null;
  console.log("⏰ 60-second success window ended. Back to ERROR mode.");
}

// Shared handler that works for both /error and /error/:status
function alternatingErrorHandler(req, res) {
  // SUCCESS MODE: all requests get 200 OK
  if (isSuccessMode) {
    console.log(`[SUCCESS MODE] 200 OK to ${req.ip}`);
    return res.status(200).json({
      status: "success",
      message:
        "Service is in success mode. Try again after 60 seconds to see an error.",
      mode: "success",
    });
  }

  // ERROR MODE (first request after timeout)
  // Immediately switch to success mode and start the 60s timer
  isSuccessMode = true;
  if (timeoutId) clearTimeout(timeoutId);
  timeoutId = setTimeout(resetToErrorMode, 60000);

  // Determine error response from URL
  let statusCode = 500;
  let message = "Internal Server Error";

  // Priority 1: path parameter (if route is /error/:status)
  if (req.params.status) {
    statusCode = parseInt(req.params.status, 10);
    if (isNaN(statusCode) || statusCode < 400 || statusCode >= 600)
      statusCode = 500;
    message = req.query.message || (statusCode === 404 ? "Not Found" : "Error");
  }
  // Priority 2: query parameter (e.g., /error?status=403&message=Forbidden)
  else if (req.query.status) {
    statusCode = parseInt(req.query.status, 10);
    if (isNaN(statusCode) || statusCode < 400 || statusCode >= 600)
      statusCode = 500;
    message = req.query.message || (statusCode === 404 ? "Not Found" : "Error");
  }

  console.log(
    `[ERROR MODE] Triggered by ${req.ip} → ${statusCode} ${message}. 60s success mode started.`,
  );

  res.status(statusCode).json({
    status: "error",
    error: {
      code: statusCode,
      message: message,
    },
    mode: "error",
    next_success_window_ms: 60000,
  });
}

// Define two routes – both use the same handler
app.get("/error", alternatingErrorHandler); // handles /error
app.get("/error/:status", alternatingErrorHandler); // handles /error/404 etc.

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log("Initial state: ERROR mode (first request will return an error)");
  console.log("Examples:");
  console.log(
    "  GET /error               → 500 Internal Server Error (default)",
  );
  console.log("  GET /error/404           → 404 Not Found");
  console.log("  GET /error?status=403    → 403 Forbidden");
  console.log(
    "  After that, all requests return 200 for 60 seconds, then cycle repeats.",
  );
});
