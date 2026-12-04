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

app.get("/api/events", async (req, res) => {
    const { search, type, sort, limit } = req.query;

    const query = { date: { $gt: new Date() } };

    if (search) {
        query.$or = [
            { title: { $regex: search, $options: "i" } },
            { location: { $regex: search, $options: "i" } },
        ];
    }

    if (type && type !== "All") {
        query.type = type;
    }

    const sorts = {
        date: { date: 1 },
        newest: { createdAt: -1 },
        title: { title: 1 },
    };

    let cursor = events.find(query).sort(sorts[sort] || sorts.date);

    if (limit) {
        cursor = cursor.limit(Number(limit));
    }

    const result = await cursor.toArray();
    res.send(result.map(withId));
});

app.get("/api/events/joined", requireAuth, async (req, res) => {
    const result = await events
        .find({ "attendees.email": req.user.email })
        .sort({ date: 1 })
        .toArray();

    res.send(result.map(withId));
});

app.get("/api/events/mine", requireAuth, async (req, res) => {
    const result = await events
        .find({ organizerEmail: req.user.email })
        .sort({ date: 1 })
        .toArray();

    res.send(result.map(withId));
});

app.get("/api/events/:id", async (req, res) => {
    const event = await events.findOne({ _id: new ObjectId(req.params.id) });

    if (!event) {
        return res.status(404).json({ message: "Event not found" });
    }

    const similar = await events
        .find({
            type: event.type,
            _id: { $ne: event._id },
            date: { $gt: new Date() },
        })
        .limit(3)
        .toArray();

    res.send({ ...withId(event), similar: similar.map(withId) });
});

app.post("/api/events", requireAuth, async (req, res) => {
    const { title, description, type, thumbnail, location, date, capacity } =
        req.body;

    if (new Date(date) <= new Date()) {
        return res.status(400).json({ message: "Date must be in the future" });
    }

    const event = {
        title,
        description,
        type,
        thumbnail,
        location,
        date: new Date(date),
        capacity: Number(capacity),
        organizerEmail: req.user.email,
        organizerName: req.user.name,
        attendees: [],
        createdAt: new Date(),
    };

    const result = await events.insertOne(event);
    res.send(result);
});

app.put("/api/events/:id", requireAuth, async (req, res) => {
    const { title, description, type, thumbnail, location, date, capacity } =
        req.body;

    if (new Date(date) <= new Date()) {
        return res.status(400).json({ message: "Date must be in the future" });
    }

    const result = await events.updateOne(
        { _id: new ObjectId(req.params.id), organizerEmail: req.user.email },
        {
            $set: {
                title,
                description,
                type,
                thumbnail,
                location,
                date: new Date(date),
                capacity: Number(capacity),
            },
        }
    );

    if (result.matchedCount === 0) {
        return res
            .status(403)
            .json({ message: "You can only update your own events" });
    }

    res.send(result);
});

app.delete("/api/events/:id", requireAuth, async (req, res) => {
    const result = await events.deleteOne({
        _id: new ObjectId(req.params.id),
        organizerEmail: req.user.email,
    });

    if (result.deletedCount === 0) {
        return res
            .status(403)
            .json({ message: "You can only delete your own events" });
    }

    res.send(result);
});

app.post("/api/events/:id/join", requireAuth, async (req, res) => {
    const id = new ObjectId(req.params.id);
    const event = await events.findOne({ _id: id });

    if (!event) {
        return res.status(404).json({ message: "Event not found" });
    }

    if (event.attendees.some((person) => person.email === req.user.email)) {
        return res
            .status(400)
            .json({ message: "You have already joined this event" });
    }

    if (event.attendees.length >= event.capacity) {
        return res.status(400).json({ message: "This event is full" });
    }

    await events.updateOne(
        { _id: id },
        {
            $push: {
                attendees: {
                    email: req.user.email,
                    name: req.user.name,
                    joinedAt: new Date(),
                },
            },
        }
    );

    res.json({ message: "You have joined this event" });
});

app.delete("/api/events/:id/join", requireAuth, async (req, res) => {
    await events.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $pull: { attendees: { email: req.user.email } } }
    );

    res.json({ message: "You have left this event" });
});

if (!process.env.VERCEL) {
    app.listen(port, () => {
        console.log(`Kindred API listening on port ${port}`);
    });
}

export default app;
