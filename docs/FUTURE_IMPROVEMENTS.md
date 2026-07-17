# Future Improvements

## 1. AI-Based Categorisation
Classify receipts and line items automatically:
- **Categories**: Groceries, Clothing, Electronics, Dining, Transport, Healthcare, Entertainment
- **Approach**: Use a lightweight classifier on the extracted store name and line item names. Start with keyword-based rules, graduate to a fine-tuned model (e.g., Vertex AI AutoML on your Firestore data) as volume grows.
- **Storage**: Add `category` field to receipt documents and `category` to item documents (schema already includes these fields as nullable).

## 2. Analytics Dashboard
- Monthly/weekly spending breakdown by category (pie chart)
- Spending trends over time (line chart)
- Top stores by frequency and spend
- Average receipt total
- **Implementation**: Aggregate queries in Firestore, or use Firebase Extensions for BigQuery export and run analytics there. For the mobile app, use `react-native-chart-kit` or `victory-native`.

## 3. Return Deadline Tracking
- Parse or manually set return window (e.g., 30 days from purchase)
- Push notifications N days before return deadline expires
- Link barcode scan data to the receipt for quick in-store returns
- **Implementation**: Add `returnDeadline: Timestamp | null` to receipt documents. Use Firebase Cloud Messaging (FCM) with a scheduled Cloud Function that checks for approaching deadlines daily.

## 4. Expense Export (CSV/PDF)
- Export filtered receipts as CSV for accounting/expense reports
- Generate PDF receipts with parsed data + original image
- **Implementation**: Cloud Function that queries Firestore, formats data, generates file, stores in Storage, returns download URL. Use `json2csv` for CSV, `pdfkit` for PDF generation.

## 5. Offline Sync
- Firestore already supports offline persistence on mobile
- Enable Firestore offline persistence in the app config
- Queue image uploads when offline, sync when connection restored
- **Implementation**: Enable `enablePersistence()` in Firestore config. Use Expo's `NetInfo` to detect connectivity and queue uploads with `expo-file-system` for local storage.

## 6. Multi-Currency Support
- Detect currency from receipt (parser already does GBP/EUR/USD)
- Allow manual currency override
- Currency conversion for total spend analytics
- **Implementation**: Use a free exchange rate API (e.g., exchangerate.host) and store converted amounts alongside originals.

## 7. Shared Receipts / Split Bills
- Share a receipt with another user
- Split items between users
- Track who owes what
- **Implementation**: Add a `sharedWith: string[]` field to receipts. Create a separate `splits` subcollection. Requires updating security rules to allow read access for shared users.

## 8. Receipt Search
- Full-text search across store names, item names, dates
- Filter by date range, amount range, category, store
- **Implementation**: Use Algolia or Typesense (Firebase Extensions available) for full-text search. For basic filtering, Firestore compound queries are sufficient.

## 9. Warranty Tracking
- Attach warranty period to electronics/appliance receipts
- Store warranty documents (PDF upload)
- Expiry notifications
- **Implementation**: Similar pattern to return deadline tracking. Add `warrantyExpiry` and `warrantyDocPath` fields.

## 10. Receipt Correction UI
- Allow users to manually edit parsed data when OCR gets it wrong
- Editable fields for store name, date, total, individual items
- **Implementation**: Add client-side write rules for specific fields on receipt documents. Build an edit mode in the ReceiptDetailScreen.
