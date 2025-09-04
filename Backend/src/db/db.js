import mongoose from "mongoose";
import dotenv from "dotenv";
import { DB_NAME } from "../constants.js";

dotenv.config();

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";

    // Append DB_NAME only once
    const finalUri = `${mongoUri}/${DB_NAME}`;

    const connectionInstance = await mongoose.connect(finalUri);

    console.log(`✅ MongoDB connected: ${connectionInstance.connection.host}`);
    console.log(`📂 Database: ${connectionInstance.connection.name}`);
  } catch (error) {
    console.error("❌ MongoDB connection error:", error.message);
    process.exit(1);
  }
};

export default connectDB;
