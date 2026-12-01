import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI, {
    dbName: "kindred",
});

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

async function run() {
    await client.connect();

    const events = client.db("kindred").collection("events");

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

run();
