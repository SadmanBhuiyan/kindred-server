import express from "express";
import cors from "cors";
import "dotenv/config";
import { connectToMongoDB } from "./db.js";
import eventsRouter from "./events.js";

const app = express();

const port = process.env.PORT || 8000;

app.use(
    cors({
        origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
        credentials: true,
    })
);

app.use(express.json());

app.get("/", (req, res) => {
    res.json({ message: "Kindred API is running" });
});

app.use("/api/events", eventsRouter);

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
});

await connectToMongoDB();

app.listen(port, () => {
    console.log(`Kindred API listening on port ${port}`);
});
