const express = require("express");
const cors = require("cors");
const { submitCode, getOutput } = require("./controllers/codeController");
require("./queue/worker");

const app = express();
app.use(cors({ origin: "http://localhost:5001", credentials: true }));

app.use(express.json());

app.post("/submit-code", submitCode);
app.get("/output/:jobId", getOutput);

const PORT = 5010;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Code Executor Microservice running at http://localhost:${PORT}`);
});
