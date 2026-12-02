const express = require("express");
const cors = require("cors");
const https = require("https");
const fs = require("fs");
const { submitCode, getOutput } = require("./controllers/codeController");
require("./queue/worker");

const app = express();
const SERVER_IP = "13.239.246.154";
const SERVER_URL = "https://ec2-13-239-246-154.ap-southeast-2.compute.amazonaws.com";
app.use(cors({
  origin: [
    `http://${SERVER_IP}:5173`,
    `https://${SERVER_IP}:5001`,
    `${SERVER_URL}:5173`,
    `${SERVER_URL}:5001`,
  ],
  credentials: true,
}));

app.use(express.json());

app.post("/submit-code", submitCode);
app.get("/output/:jobId", getOutput);

const PORT = 5010;
const options = {
  key: fs.readFileSync("/home/ubuntu/certs/privkey.pem"),
  cert: fs.readFileSync("/home/ubuntu/certs/fullchain.pem"),
};
https.createServer(options, app).listen(PORT, "0.0.0.0", () => {
  console.log(`Code Executor Microservice running at https://${SERVER_IP}:${PORT}`);
});
