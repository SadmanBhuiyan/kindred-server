import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import { createRemoteJWKSet, jwtVerify } from "jose";

const app = express();
const port = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());

const client = new MongoClient(process.env.MONGODB_URI);

await client.connect();
console.log("You successfully connected to MongoDB!");

const events = client.db("kindred").collection("events");

const jwks = createRemoteJWKSet(
    new URL(`${process.env.BETTER_AUTH_URL}/api/auth/jwks`)
);

async function requireAuth(req, res, next) {
    const token = (req.headers.authorization || "").replace("Bearer ", "");

    if (!token) {
        return res.status(401).json({ message: "Please log in first" });
    }

    try {
        const { payload } = await jwtVerify(token, jwks);
        req.user = payload;
        next();
    } catch {
        res.status(401).json({ message: "Invalid token" });
    }
}

const withId = (doc) => ({ ...doc, id: doc._id.toString() });

app.get("/", (req, res) => {
    res.json({ message: "Kindred API is running" });
});

app.listen(port, () => {
    console.log(`Kindred API listening on port ${port}`);
});
