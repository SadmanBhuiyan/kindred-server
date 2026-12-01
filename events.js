import { Router } from "express";
import { ObjectId } from "mongodb";
import { events } from "./db.js";
import { requireAuth } from "./auth.js";
import { validateEvent } from "./validation.js";

const router = Router();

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

router.get("/", async (req, res) => {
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

router.get("/joined", requireAuth, async (req, res) => {
    const list = await events
        .find({ "attendees.email": req.user.email })
        .sort({ date: 1 })
        .toArray();

    res.json(list.map(toEvent));
});

router.get("/mine", requireAuth, async (req, res) => {
    const list = await events
        .find({ organizerEmail: req.user.email })
        .sort({ date: 1 })
        .toArray();

    res.json(list.map(toEvent));
});

router.get("/:id", async (req, res) => {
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

router.post("/", requireAuth, async (req, res) => {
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

router.put("/:id", requireAuth, async (req, res) => {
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

router.delete("/:id", requireAuth, async (req, res) => {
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

router.post("/:id/join", requireAuth, async (req, res) => {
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

router.delete("/:id/join", requireAuth, async (req, res) => {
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

export default router;
