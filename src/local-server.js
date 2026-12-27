import mongoose from "mongoose";
import app, { config, verifyEmail } from "./index.js";

try {
  await verifyEmail();
  console.log("Email server connected");
} catch (error) {
  console.error("Email server connection failed:", error.message);
}

const server = app.listen(config.port, () =>
  console.log(`HTTP server listening on port ${config.port}`),
);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  });
}