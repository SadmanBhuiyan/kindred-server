import express from "express";
import "dotenv/config";
import { MongoClient } from "mongodb";

const app = express();

const port = 8000;

app.get("/", (req, res) => {
    res.send("Project started...");
});



// Pin the database so every client.db() call lands in "kindred"
const client = new MongoClient(process.env.MONGODB_URI, {
    dbName: "kindred",
});

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

connectToMongoDB();



app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
});
