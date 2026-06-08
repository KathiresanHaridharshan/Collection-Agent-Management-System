import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK (server-side only)
// This bypasses Firestore Security Rules and should ONLY be used in server-side code (API routes, auth)
if (!admin.apps.length) {
  const projectId = process.env.FIREBASE_PROJECT_ID || 'cams-339c6';
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (clientEmail && privateKey) {
    // Use service account credentials if provided (required for Vercel)
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
    });
  } else {
    // Fallback: use application default credentials (works in GCP environments)
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId,
    });
  }
}

const adminDb = admin.firestore();

export { adminDb };
