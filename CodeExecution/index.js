const express = require("express");
const cors = require("cors");
const https = require("https");
const fs = require("fs");
const { submitCode, getOutput } = require("./controllers/codeController");
require("./queue/worker");

const app = express();
app.use(cors({
  origin: ["http://localhost:5001", "https://13.239.246.154:5001"],
  credentials: true,
}));

app.use(express.json());

app.post("/submit-code", submitCode);
app.get("/output/:jobId", getOutput);

const PORT = 5010;
const options = {
  key: fs.readFileSync("/etc/letsencrypt/live/13.239.246.154/privkey.pem"),
  cert: fs.readFileSync("/etc/letsencrypt/live/13.239.246.154/fullchain.pem"),
};
https.createServer(options, app).listen(PORT, "0.0.0.0", () => {
  console.log(`Code Executor Microservice running at https://13.239.246.154:${PORT}`);
});
