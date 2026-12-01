import { Router } from "express";
import { ObjectId } from "mongodb";
import { events } from "./db.js";
import { requireAuth } from "./auth.js";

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

export default router;
