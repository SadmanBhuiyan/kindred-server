import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import { createRemoteJWKSet, jwtVerify } from "jose";

const app = express();
const port = process.env.PORT || 8000;

const client = new MongoClient(process.env.MONGODB_URI, {
    dbName: "kindred",
});
const events = client.db("kindred").collection("events");

app.use(
    cors({
        origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
        credentials: true,
    })
);

app.use(express.json());

// JWT verification

let jwks;

function getJwks() {
    if (!jwks) {
        jwks = createRemoteJWKSet(
            new URL(`${process.env.BETTER_AUTH_URL}/api/auth/jwks`)
        );
    }

    return jwks;
}

async function requireAuth(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
        return res.status(401).json({ message: "Please log in first" });
    }

    try {
        const { payload } = await jwtVerify(token, getJwks());
        req.user = payload;
        next();
    } catch {
        res.status(401).json({ message: "Invalid or expired token" });
    }
}

// Helpers

const EVENT_TYPES = [
    "Cleanup",
    "Plantation",
    "Donation",
    "Education",
    "Healthcare",
    "Food Relief",
];

function toEvent(doc) {
    return {
        id: doc._id.toString(),
        title: doc.title,
        description: doc.description,
        type: doc.type,
        thumbnail: doc.thumbnail,
        location: doc.location,
        date: doc.date,
        capacity: doc.capacity,
        organizerEmail: doc.organizerEmail,
        organizerName: doc.organizerName,
        attendees: doc.attendees || [],
        createdAt: doc.createdAt,
    };
}

function findId(id) {
    try {
        return new ObjectId(id);
    } catch {
        return null;
    }
}

function validateEvent(data) {
    if (!data.title || data.title.trim().length < 3) {
        return "Title must be at least 3 characters long";
    }

    if (!data.description || data.description.trim().length < 10) {
        return "Description must be at least 10 characters long";
    }

    if (!EVENT_TYPES.includes(data.type)) {
        return "Please choose a valid event type";
    }

    if (
        !data.thumbnail ||
        !(data.thumbnail.startsWith("http") || data.thumbnail.startsWith("/"))
    ) {
        return "Thumbnail must be a valid image URL";
    }

    if (!data.location || data.location.trim().length < 3) {
        return "Location must be at least 3 characters long";
    }

    if (!data.date || Number.isNaN(new Date(data.date).getTime())) {
        return "Please choose a valid event date";
    }

    if (new Date(data.date) <= new Date()) {
        return "Event date must be in the future";
    }

    if (Number(data.capacity) < 1) {
        return "Capacity must be at least 1";
    }

    return null;
}

// Routes

app.get("/", (req, res) => {
    res.json({ message: "Kindred API is running" });
});

app.get("/api/events", async (req, res) => {
    const { limit, search, type, sort } = req.query;

    const filter = { date: { $gt: new Date() } };

    if (search) {
        filter.$or = [
            { title: { $regex: search, $options: "i" } },
            { location: { $regex: search, $options: "i" } },
        ];
    }

    if (type && type !== "All") {
        filter.type = type;
    }

    const sortOptions = {
        date: { date: 1 },
        newest: { createdAt: -1 },
        title: { title: 1 },
    };

    let cursor = events.find(filter).sort(sortOptions[sort] || sortOptions.date);

    if (limit) {
        cursor = cursor.limit(Number(limit));
    }

    const list = await cursor.toArray();
    res.json(list.map(toEvent));
});

app.get("/api/events/joined", requireAuth, async (req, res) => {
    const list = await events
        .find({ "attendees.email": req.user.email })
        .sort({ date: 1 })
        .toArray();

    res.json(list.map(toEvent));
});

app.get("/api/events/mine", requireAuth, async (req, res) => {
    const list = await events
        .find({ organizerEmail: req.user.email })
        .sort({ date: 1 })
        .toArray();

    res.json(list.map(toEvent));
});

app.get("/api/events/:id", async (req, res) => {
    const id = findId(req.params.id);

    if (!id) {
        return res.status(400).json({ message: "Invalid event id" });
    }

    const event = await events.findOne({ _id: id });

    if (!event) {
        return res.status(404).json({ message: "Event not found" });
    }

    const similar = await events
        .find({
            type: event.type,
            _id: { $ne: id },
            date: { $gt: new Date() },
        })
        .limit(3)
        .toArray();

    res.json({ ...toEvent(event), similar: similar.map(toEvent) });
});

app.post("/api/events", requireAuth, async (req, res) => {
    const error = validateEvent(req.body);

    if (error) {
        return res.status(400).json({ message: error });
    }

    const event = {
        title: req.body.title.trim(),
        description: req.body.description.trim(),
        type: req.body.type,
        thumbnail: req.body.thumbnail.trim(),
        location: req.body.location.trim(),
        date: new Date(req.body.date),
        capacity: Number(req.body.capacity),
        organizerEmail: req.user.email,
        organizerName: req.user.name || req.user.email,
        attendees: [],
        createdAt: new Date(),
    };

    const result = await events.insertOne(event);
    res.status(201).json(toEvent({ ...event, _id: result.insertedId }));
});

app.put("/api/events/:id", requireAuth, async (req, res) => {
    const id = findId(req.params.id);

    if (!id) {
        return res.status(400).json({ message: "Invalid event id" });
    }

    const event = await events.findOne({ _id: id });

    if (!event) {
        return res.status(404).json({ message: "Event not found" });
    }

    if (event.organizerEmail !== req.user.email) {
        return res.status(403).json({ message: "You can only update your own events" });
    }

    const error = validateEvent(req.body);

    if (error) {
        return res.status(400).json({ message: error });
    }

    await events.updateOne(
        { _id: id },
        {
            $set: {
                title: req.body.title.trim(),
                description: req.body.description.trim(),
                type: req.body.type,
                thumbnail: req.body.thumbnail.trim(),
                location: req.body.location.trim(),
                date: new Date(req.body.date),
                capacity: Number(req.body.capacity),
            },
        }
    );

    const updated = await events.findOne({ _id: id });
    res.json(toEvent(updated));
});

app.delete("/api/events/:id", requireAuth, async (req, res) => {
    const id = findId(req.params.id);

    if (!id) {
        return res.status(400).json({ message: "Invalid event id" });
    }

    const event = await events.findOne({ _id: id });

    if (!event) {
        return res.status(404).json({ message: "Event not found" });
    }

    if (event.organizerEmail !== req.user.email) {
        return res.status(403).json({ message: "You can only delete your own events" });
    }

    await events.deleteOne({ _id: id });
    res.json({ message: "Event deleted" });
});

app.post("/api/events/:id/join", requireAuth, async (req, res) => {
    const id = findId(req.params.id);

    if (!id) {
        return res.status(400).json({ message: "Invalid event id" });
    }

    const event = await events.findOne({ _id: id });

    if (!event) {
        return res.status(404).json({ message: "Event not found" });
    }

    if (new Date(event.date) <= new Date()) {
        return res.status(400).json({ message: "This event has already passed" });
    }

    const attendees = event.attendees || [];

    if (attendees.some((person) => person.email === req.user.email)) {
        return res.status(400).json({ message: "You have already joined this event" });
    }

    if (attendees.length >= event.capacity) {
        return res.status(400).json({ message: "This event is full" });
    }

    await events.updateOne(
        { _id: id },
        {
            $push: {
                attendees: {
                    email: req.user.email,
                    name: req.user.name || req.user.email,
                    joinedAt: new Date(),
                },
            },
        }
    );

    res.json({ message: "You have joined this event" });
});

app.delete("/api/events/:id/join", requireAuth, async (req, res) => {
    const id = findId(req.params.id);

    if (!id) {
        return res.status(400).json({ message: "Invalid event id" });
    }

    await events.updateOne(
        { _id: id },
        { $pull: { attendees: { email: req.user.email } } }
    );

    res.json({ message: "You have left this event" });
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
});

// Seed script

function daysFromNow(days, hour) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return date;
}

function makeAttendees(count, prefix) {
    return Array.from({ length: count }, (_, index) => ({
        email: `${prefix}${index + 1}@example.com`,
        name: `Volunteer ${index + 1}`,
        joinedAt: new Date(),
    }));
}

const seedEvents = [
    {
        title: "Winter Clothes Distribution",
        description:
            "Collecting and handing over warm jackets, blankets, and thermal clothing to underprivileged families ahead of winter.",
        type: "Donation",
        thumbnail: "/events/1.jpg",
        location: "Mirpur 10, Dhaka",
        date: daysFromNow(5, 9),
        capacity: 60,
        organizerEmail: "kindred.team@example.com",
        organizerName: "Kindred Team",
        attendees: makeAttendees(48, "winter"),
    },
    {
        title: "Community Tree Plantation",
        description:
            "Planting 500 indigenous fruit and shade trees along community walkway paths and primary school boundaries.",
        type: "Plantation",
        thumbnail: "/events/2.jpg",
        location: "Uttara Sector 7 Park, Dhaka",
        date: daysFromNow(9, 8),
        capacity: 100,
        organizerEmail: "kindred.team@example.com",
        organizerName: "Kindred Team",
        attendees: makeAttendees(82, "tree"),
    },
    {
        title: "Buriganga River Cleanup",
        description:
            "A morning of collecting plastic waste from the riverbank with local volunteers, gloves, and safety gear provided.",
        type: "Cleanup",
        thumbnail: "/events/3.jpg",
        location: "Sadarghat, Old Dhaka",
        date: daysFromNow(14, 7),
        capacity: 40,
        organizerEmail: "kindred.team@example.com",
        organizerName: "Kindred Team",
        attendees: makeAttendees(12, "river"),
    },
    {
        title: "Free Weekend Tutoring",
        description:
            "Volunteer tutors helping primary school children with maths, English, and science every Saturday morning.",
        type: "Education",
        thumbnail: "/events/4.jpg",
        location: "Mohammadpur, Dhaka",
        date: daysFromNow(20, 10),
        capacity: 30,
        organizerEmail: "kindred.team@example.com",
        organizerName: "Kindred Team",
        attendees: makeAttendees(9, "tutor"),
    },
    {
        title: "Free Health Checkup Camp",
        description:
            "Doctors and volunteers offering free blood pressure, sugar, and eye checkups for elderly residents.",
        type: "Healthcare",
        thumbnail: "/events/5.jpg",
        location: "Dhanmondi, Dhaka",
        date: daysFromNow(26, 9),
        capacity: 80,
        organizerEmail: "kindred.team@example.com",
        organizerName: "Kindred Team",
        attendees: makeAttendees(55, "health"),
    },
    {
        title: "Ramadan Food Relief Drive",
        description:
            "Packing and distributing monthly food boxes to families in need across Old Dhaka neighbourhoods.",
        type: "Food Relief",
        thumbnail: "/events/6.jpg",
        location: "Old Dhaka",
        date: daysFromNow(33, 16),
        capacity: 120,
        organizerEmail: "kindred.team@example.com",
        organizerName: "Kindred Team",
        attendees: makeAttendees(96, "food"),
    },
];

async function seed() {
    await client.connect();

    await events.deleteMany({ seeded: true });
    await events.insertMany(
        seedEvents.map((event) => ({
            ...event,
            seeded: true,
            createdAt: new Date(),
        }))
    );

    console.log(`Seeded ${seedEvents.length} events`);
    await client.close();
}

async function start() {
    await client.connect();
    console.log("Connected to MongoDB");

    app.listen(port, () => {
        console.log(`Kindred API listening on port ${port}`);
    });
}

if (process.argv[2] === "seed") {
    seed();
} else {
    start();
}
