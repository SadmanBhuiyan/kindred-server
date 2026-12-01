import { createRemoteJWKSet, jwtVerify } from "jose";

let jwks;

function getJwks() {
    if (!jwks) {
        jwks = createRemoteJWKSet(
            new URL(`${process.env.BETTER_AUTH_URL}/api/auth/jwks`)
        );
    }

    return jwks;
}

export async function requireAuth(req, res, next) {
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
