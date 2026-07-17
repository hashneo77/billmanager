# Deployment Guide

## Prerequisites

- Node.js 18+
- npm or yarn
- Firebase CLI: `npm install -g firebase-tools`
- Expo CLI: `npm install -g expo-cli`
- Google Cloud account with billing enabled
- A physical device for camera testing (emulators won't work for camera)

## 1. Firebase Project Setup

```bash
# Login to Firebase
firebase login

# Create a new project (or use existing)
firebase projects:create receipt-manager-prod

# Set as default project
firebase use receipt-manager-prod
```

### Enable services in Firebase Console (https://console.firebase.google.com):

1. **Authentication** → Sign-in method → Enable "Email/Password"
2. **Firestore Database** → Create database → Choose `europe-west2` (London) location → Start in production mode
3. **Storage** → Get started → Choose `europe-west2` location → Start in production mode

## 2. Google Cloud Vision API Setup

```bash
# Enable the Vision API on your GCP project (same project as Firebase)
gcloud services enable vision.googleapis.com --project=receipt-manager-prod
```

The Cloud Functions use Application Default Credentials (ADC) — no separate service account key is needed when running on Firebase infrastructure. The default service account has Vision API access.

### For local development/emulator:

```bash
# Create a service account key for local testing
gcloud iam service-accounts keys create ./service-account.json \
  --iam-account=receipt-manager-prod@appspot.gserviceaccount.com

# Set environment variable
export GOOGLE_APPLICATION_CREDENTIALS="./service-account.json"
```

**IMPORTANT**: Never commit `service-account.json` to git. It's already in `.gitignore`.

## 3. Environment Variables

### Mobile App (`app/.env`)

```bash
cp app/.env.example app/.env
```

Fill in values from Firebase Console → Project Settings → General → Your apps → Web app config:

```
EXPO_PUBLIC_FIREBASE_API_KEY=your-api-key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
EXPO_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abcdef
```

### Cloud Functions

No `.env` file needed — Cloud Functions use the Firebase project's default credentials and configuration automatically.

## 4. Deploy Security Rules

```bash
# From project root
firebase deploy --only firestore:rules
firebase deploy --only storage
```

## 5. Deploy Firestore Indexes

```bash
firebase deploy --only firestore:indexes
```

## 6. Deploy Cloud Functions

```bash
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions
```

Verify deployment:
```bash
firebase functions:log
```

## 7. Run the Mobile App

```bash
cd app
npm install

# Start Expo dev server
npx expo start

# Scan QR code with Expo Go app on your phone
# Or press 'a' for Android emulator / 'i' for iOS simulator
```

## 8. Test the Full Flow

1. Open the app → Register a new account
2. Navigate to the Camera tab
3. Take a photo of a receipt (or pick from gallery)
4. Tap "Upload"
5. Watch the receipt appear in the Receipts tab with "Processing" status
6. After 5-15 seconds, status changes to "Completed" with parsed data
7. Tap the receipt to view details, line items, and the original image
8. Try the barcode scanner from the detail screen

## 9. Firebase Emulator (Local Development)

For local development without hitting production:

```bash
# Start all emulators
firebase emulators:start

# In a separate terminal, start the app pointing to emulators
cd app
EXPO_PUBLIC_USE_EMULATOR=true npx expo start
```

Note: Vision API calls will still hit the real API even with emulators. Mock the OCR response for fully offline development.

## 10. Production Build

### Android (APK/AAB)

```bash
cd app
eas build --platform android --profile production
```

### iOS (IPA)

```bash
cd app
eas build --platform ios --profile production
```

Requires an Apple Developer account ($99/year).

## Troubleshooting

### "Permission denied" on Cloud Function
- Check that the Cloud Function's service account has `roles/storage.objectViewer` and `roles/datastore.user`
- These are granted by default for the App Engine default service account

### "DEADLINE_EXCEEDED" on Vision API
- Image may be too large. The app compresses to 1200px wide, but if uploads are bypassing the app, enforce size in Storage rules
- Cloud Function timeout is set to 120s, which should be sufficient

### "No text extracted" errors
- Receipt photo may be blurry or poorly lit
- Vision API works best with: good contrast, minimal skew, no shadows
- Try the "Retry" button after uploading a better photo

### Firestore "permission-denied"
- Verify the user is authenticated
- Check that the document path matches `users/{userId}/receipts/{receiptId}`
- Receipt writes must come from Cloud Functions (admin SDK), not the client
