
import express from "express";
import https from "https";
import fs from "fs";
import { Server } from "socket.io";
import cors from "cors";
import { createClient } from "redis";
import mongoose from "mongoose";
import dotenv from "dotenv";
import Room from "../backend/src/models/Room.js";

dotenv.config({ path: "../.env" });

const app = express();
app.use(cors());

const SERVER_IP = "13.239.246.154";
const SERVER_URL = "https://ec2-13-239-246-154.ap-southeast-2.compute.amazonaws.com";
const options = {
  key: fs.readFileSync("/home/ubuntu/certs/privkey.pem"),
  cert: fs.readFileSync("/home/ubuntu/certs/fullchain.pem"),
};
const server = https.createServer(options, app);

const io = new Server(server, {
  cors: {
    origin: [
      `http://${SERVER_IP}:5173`,
      `http://${SERVER_IP}:5174`,
      `https://${SERVER_IP}:5001`,
      `${SERVER_URL}:5173`,
      `${SERVER_URL}:5174`,
      `${SERVER_URL}:5001`,
    ],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

const PORT = 5000;

async function startServer() {
  try {
    // Check required environment variable
    if (!process.env.CONNECTION_STRING) {
      throw new Error(
        "CONNECTION_STRING is missing. Check backend/.env"
      );
    }

    // Connect to MongoDB
    await mongoose.connect(process.env.CONNECTION_STRING);
    console.log("RoomSocket connected to MongoDB");

    // Connect to Redis
    const redisClient = createClient({
      url: process.env.REDIS_URL || "redis://localhost:6379",
    });

    redisClient.on("error", (err) => {
      console.error("Redis error:", err);
    });

    await redisClient.connect();
    console.log("RoomSocket connected to Redis");

    io.on("connection", (socket) => {
      console.log("Client connected:", socket.id);

      socket.on("join-room", async (roomId) => {
        try {
          socket.join(roomId);

          const redisKey = `room:${roomId}:code`;
          let code = await redisClient.get(redisKey);

          // If Redis has no code, retrieve it from MongoDB
          if (code === null) {
            console.log("Room ID:", roomId);
            console.log("MongoDB readyState:", mongoose.connection.readyState);
            console.log("Global connection:", mongoose.connection.readyState);
console.log("Room model connection:", Room.db.readyState);
console.log("Same connection:", Room.db === mongoose.connection);
await Room.db.openUri(process.env.CONNECTION_STRING);
console.log("Room model connected to MongoDB");
          console.log("Room collection:", Room.collection.name);
// const room = await Room.findById(roomId);/
            const room = await Room.findById(roomId);
            if (room) {
              code = room.currentCode ?? "";
              await redisClient.set(redisKey, code);
            }
          }

          // Send the current code to the joining client
          if (code !== null && code !== undefined) {
            socket.emit("code-update", { code });
          }
        } catch (err) {
          console.error("Error joining room:", err);
        }
      });

      socket.on("code-change", async ({ roomId, code }) => {
        if (!roomId || typeof code !== "string") {
          return;
        }

        try {
          const redisKey = `room:${roomId}:code`;

          // Save the latest code in Redis
          await redisClient.set(redisKey, code);

          // Broadcast to other users in the room
          socket.to(roomId).emit("code-update", { code });
        } catch (err) {
          console.error("Failed to process code change:", err);
        }
      });

      // Save the latest code to MongoDB when clients leave
      socket.on("disconnecting", async () => {
        const rooms = [...socket.rooms].filter(
          (roomId) => roomId !== socket.id
        );

        for (const roomId of rooms) {
          try {
            const code = await redisClient.get(`room:${roomId}:code`);

            if (code !== null) {
              await Room.findByIdAndUpdate(roomId, {
                currentCode: code,
              });
            }
          } catch (err) {
            console.error("Failed to save room code:", err);
          }
        }
      });

      socket.on("disconnect", () => {
        console.log("Client disconnected:", socket.id);
      });
    });

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Socket.IO server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start RoomSocket:", err);
    process.exit(1);
  }
}

startServer();
