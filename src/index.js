import mongoose from "mongoose";
import { createApp } from "./create-app.js";
import { adapters } from "./config/adapters.js";
import { loadEnv } from "./config/env.js";

const config = loadEnv();
const { email, verifyEmail } = adapters();

try {
  await mongoose.connect(config.mongoUri);
  console.log("MongoDB connected");
} catch (error) {
  console.error("MongoDB connection failed:", error.message);
  throw error;
}

const app = createApp({ config, email });

export { config, verifyEmail };
export default app;
