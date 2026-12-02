// chatServer.js
import https from "https";
import fs from "fs";
import express from "express";
import { Server } from "socket.io";
import Redis from "ioredis";

const app = express();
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
      `https://${SERVER_IP}:5001`,
      `${SERVER_URL}:5173`,
      `${SERVER_URL}:5001`,
    ],
    methods: ["GET", "POST"],
  }
});

const redis = new Redis();

function getRoomKey(a, b) {
  return [a, b].sort().join("-");
}

io.on("connection", (socket) => {
  console.log("🔌 Socket connected:", socket.id);

  socket.on("join-chat", async ({ roomId }) => {
    socket.join(roomId);
    console.log(`👥 ${socket.id} joined room ${roomId}`);

    const raw = await redis.lrange(roomId, -50, -1);
    const history = raw.map((r) => JSON.parse(r));
    socket.emit("chat-history", history);
  });

  socket.on("send-message", async ({ roomId, message }) => {
    // Save to Redis
    await redis.rpush(roomId, JSON.stringify(message));

    // Broadcast to everyone except the sender
    socket.to(roomId).emit("receive-message", message);
  });

  socket.on("disconnect", () => {
    console.log("❌ Socket disconnected:", socket.id);
  });
});

server.listen(5002, "0.0.0.0", () => {
  console.log("🚀 Chat Server listening on port 5002");
});
