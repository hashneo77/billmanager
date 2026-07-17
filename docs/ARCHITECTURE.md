# Receipt Manager — Architecture

## Data Flow

```
[Mobile App]
     |
     | 1. User takes photo / picks from gallery
     | 2. Image compressed to 1200px wide, 85% JPEG quality
     |
     v
[Firebase Storage]
     |  Path: receipts/{userId}/{timestamp}_receipt.jpg
     |
     | 3. Storage onFinalize trigger fires
     v
[Cloud Function: onReceiptUploaded]
     |
     | 4. Creates Firestore doc (status: "processing")
     | 5. Sends image URI to Google Cloud Vision API
     |    (documentTextDetection for receipt-optimised OCR)
     |
     v
[Google Cloud Vision API]
     |
     | 6. Returns full text + per-block confidence scores
     v
[Receipt Parser]
     |
     | 7. Regex-based extraction:
     |    - Store name (first non-numeric line)
     |    - Date (UK DD/MM/YYYY priority)
     |    - Line items (3 pattern strategies)
     |    - Totals (searches bottom-up)
     |    - Payment method (keyword matching)
     |
     v
[Firestore]
     |  8. Batch write:
     |     - Update receipt doc (status: "completed")
     |     - Write line items to subcollection
     |
     v
[Mobile App — Real-time Listener]
     |
     | 9. onSnapshot fires, UI updates instantly
     | 10. User sees parsed receipt with image side-by-side
```

## Firestore Data Model

### Collection: `users/{userId}`

```json
{
  "email": "user@example.com",
  "createdAt": "Timestamp",
  "receiptCount": 0,
  "settings": {
    "currency": "GBP",
    "dateFormat": "DD/MM/YYYY"
  }
}
```

### Collection: `users/{userId}/receipts/{receiptId}`

```json
{
  "userId": "abc123",
  "imageUrl": "https://storage.googleapis.com/...",
  "storagePath": "receipts/abc123/1700000000_receipt.jpg",
  "thumbnailUrl": null,
  "status": "completed",
  "errorMessage": null,
  "storeName": "TESCO",
  "storeAddress": "123 High Street, London, SW1A 1AA",
  "storePhone": "020 1234 5678",
  "date": "2025-12-15",
  "time": "14:32",
  "subtotal": 12.50,
  "tax": 2.50,
  "total": 15.00,
  "paymentMethod": "Contactless",
  "currency": "GBP",
  "rawText": "TESCO\n123 High Street...",
  "confidence": 0.94,
  "itemCount": 3,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp",
  "processedAt": "Timestamp"
}
```

### Subcollection: `users/{userId}/receipts/{receiptId}/items/{itemId}`

```json
{
  "receiptId": "receipt123",
  "name": "Semi Skimmed Milk 2L",
  "quantity": 1,
  "unitPrice": 1.45,
  "totalPrice": 1.45,
  "category": null,
  "barcode": null,
  "orderIndex": 0
}
```

## Security Model

### Firestore Rules
- Users can only read documents under their own `users/{userId}` path
- Receipt creation and updates are restricted to Cloud Functions (admin SDK)
- Users can delete their own receipts (triggers cascade cleanup)
- `createdAt` field is immutable on user profile updates

### Storage Rules
- Upload path enforced: `receipts/{userId}/{filename}`
- Only image MIME types accepted (`image/*`)
- Max file size: 10MB
- Users can only read/delete their own files
- No overwrites allowed (create-only)

### Authentication
- Firebase Auth with email/password
- Auth state persisted in AsyncStorage for React Native
- All Firestore/Storage operations require valid auth token

## GDPR Considerations (UK Users)

1. **Data Minimisation**: Only extract and store data necessary for receipt management. Raw OCR text is stored for reprocessing but can be purged separately.

2. **Right to Access**: Settings screen includes "GDPR Data Request" — implement as a Cloud Function that exports all user data as JSON.

3. **Right to Erasure**: "Delete All Data" in settings triggers cascade deletion of:
   - User profile document
   - All receipt documents and subcollections
   - All images in Storage
   - Firebase Auth account

4. **Data Location**: Cloud Functions deployed to `europe-west2` (London). Firestore should use `europe-west2` or `eur3` (multi-region Europe). Storage bucket in EU region.

5. **Consent**: No third-party analytics or tracking. Receipt images are sent to Google Cloud Vision API for processing only — Google's DPA covers this under their Cloud terms.

6. **Retention**: No automatic retention policy. Users control their own data lifecycle. Consider adding configurable auto-delete after N months.

7. **Privacy Policy**: Required before App Store/Play Store submission. Must disclose: Firebase Auth data, receipt image storage, Google Vision API processing.

## Cost Considerations

### Google Cloud Vision API
- **First 1,000 units/month**: Free
- **1,001–5,000,000 units/month**: $1.50 per 1,000 units
- One receipt = 1 unit (DOCUMENT_TEXT_DETECTION)
- **Estimate**: 500 receipts/month = Free tier

### Firebase Storage
- **5GB free**, then $0.026/GB/month
- Average receipt image (compressed): ~200KB
- 1,000 receipts = ~200MB = Free tier
- **Estimate**: Well within free tier for single user

### Firestore
- **50,000 reads/day free**, 20,000 writes/day free
- Each receipt view = 1 read (receipt) + N reads (items)
- Each upload = 1 write (receipt) + N writes (items)
- **Estimate**: Easily within free tier for personal use

### Firebase Auth
- **Free** for email/password (unlimited users)

### Total Monthly Cost (Personal Use)
- **$0** — fits entirely within Firebase/GCP free tiers
- At scale (10,000+ receipts/month): ~$15-30/month
