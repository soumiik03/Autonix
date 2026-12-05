import "dotenv/config";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const localServiceAccountPath = fileURLToPath(new URL("../serviceAccountKey.json", import.meta.url));

function getFirebaseCredential() {
    // Render should store this as a secret environment variable. The JSON form
    // is convenient when copying the service account from Firebase/GCP.
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
        try {
            return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
        } catch {
            throw new Error("FIREBASE_SERVICE_ACCOUNT must contain valid JSON");
        }
    }

    // Keep local development compatible with the ignored service-account file.
    // Production should use Render environment variables instead.
    if (existsSync(localServiceAccountPath)) {
        return cert(JSON.parse(readFileSync(localServiceAccountPath, "utf8")));
    }

    const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;

    if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
        throw new Error(
            "Missing Firebase credentials. Set FIREBASE_SERVICE_ACCOUNT or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY."
        );
    }

    return cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    });
}

export const app = getApps()[0] ?? initializeApp({
    credential: getFirebaseCredential(),
});
