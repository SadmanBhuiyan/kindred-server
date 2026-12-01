export const EVENT_TYPES = [
    "Cleanup",
    "Plantation",
    "Donation",
    "Education",
    "Healthcare",
    "Food Relief",
];

export function validateEvent(data) {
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
