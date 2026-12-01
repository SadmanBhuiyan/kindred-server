import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI, {
    dbName: "kindred",
});

export const db = client.db("kindred");
export const events = db.collection("events");

export async function connectToMongoDB() {
    await client.connect();
    console.log("Connected to MongoDB");
    return client;
}
