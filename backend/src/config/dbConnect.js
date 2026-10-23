import mongoose from "mongoose";
import { createClient } from "redis";
import dotenv from "dotenv";

dotenv.config();

const redis = createClient();

redis.on("error", (error) => {
    console.error("Redis Error:", error);
});

export async function dbConnect() {
    try {
        // change this to env once fixed . 
        let CONNECTION_STRING = "mongodb://127.0.0.1:27017/COLLAB_CODE_EDITOR";
        const connect = await mongoose.connect(CONNECTION_STRING);
        console.log("MongoDB connected:", connect.connection.host, connect.connection.name);
        await redis.connect();
        console.log("Redis connected");
    } catch (e) {
        console.log("REDIS CONNECTION FAILED");
        console.error("Connection error:", e);
    }
}

export default redis;
