// backend/config/firebase.js
const admin = require('firebase-admin');

// Parse the service account from the first JSON object in your .env file
let serviceAccount;

try {
  // First, try to parse from FIREBASE_SERVICE_ACCOUNT if it exists
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  } else {
    // Otherwise, construct from individual environment variables
    serviceAccount = {
      type: "service_account",
      project_id: process.env.FIREBASE_PROJECT_ID || "elimukit",
      private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
      private_key: process.env.FIREBASE_PRIVATE_KEY 
        ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        : undefined,
      client_email: process.env.FIREBASE_CLIENT_EMAIL || "firebase-adminsdk-fbsvc@elimukit.iam.gserviceaccount.com",
      client_id: process.env.FIREBASE_CLIENT_ID,
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      client_x509_cert_url: process.env.FIREBASE_CLIENT_CERT_URL,
      universe_domain: "googleapis.com"
    };
  }

  // Validate required fields
  if (!serviceAccount.project_id) {
    throw new Error('Missing project_id in service account');
  }
  if (!serviceAccount.private_key) {
    throw new Error('Missing private_key in service account');
  }
  if (!serviceAccount.client_email) {
    throw new Error('Missing client_email in service account');
  }

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}.firebaseio.com`,
    storageBucket: `${serviceAccount.project_id}.appspot.com`
  });

  console.log('✅ Firebase Admin initialized successfully');
  console.log(`📦 Project: ${serviceAccount.project_id}`);

} catch (error) {
  console.error('❌ Firebase initialization error:', error.message);
  console.error('💡 Please check your .env file configuration');
  process.exit(1);
}

const db = admin.firestore();
const auth = admin.auth();
const storage = admin.storage();

// Firestore settings
db.settings({
  timestampsInSnapshots: true
});

module.exports = admin;
module.exports.db = db;
module.exports.auth = auth;
module.exports.storage = storage;