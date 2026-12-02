
import express from "express";
import https from "https";
import fs from "fs";
import cookieParser from "cookie-parser";
import path from "path";
import dotenv from "dotenv";
import cors from "cors";

import { dbConnect } from "./config/dbConnect.js";
import { rateLimiter } from "./middleWare/ratelimit.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";

dotenv.config({ path: path.resolve("../.env") });

const app = express();
const PORT = process.env.PORT || 5001;
const SERVER_IP = "13.239.246.154";
const SERVER_URL = "https://ec2-13-239-246-154.ap-southeast-2.compute.amazonaws.com";
const options = {
  key: fs.readFileSync("/home/ubuntu/certs/privkey.pem"),
  cert: fs.readFileSync("/home/ubuntu/certs/fullchain.pem"),
};

app.use(express.json());
app.use(cookieParser());

app.use(
  cors({
    origin: [
      `http://${SERVER_IP}:5173`,
      `http://${SERVER_IP}:5174`,
      `https://${SERVER_IP}:5001`,
      `${SERVER_URL}:5173`,
      `${SERVER_URL}:5174`,
      `${SERVER_URL}:5001`,
    ],
    credentials: true,
  })
);

app.use(rateLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);

// Serve the built frontend
const frontendPath = path.resolve("../frontend/dist");
app.use(express.static(frontendPath));

app.get("/{*any}", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

async function startServer() {
  try {
    await dbConnect();

    https.createServer(options, app).listen(PORT, "0.0.0.0", () => {
      console.log(`HTTPS backend server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start backend:", error);
    process.exit(1);
  }
}

startServer();
