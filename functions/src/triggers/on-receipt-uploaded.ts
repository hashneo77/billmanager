import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";
import { extractTextFromImage } from "../ocr/vision-client";
import { parseReceiptText } from "../parsing/receipt-parser";
import { extractUserIdFromPath, getSignedUrl, isImageFile } from "../utils/storage";
import { ReceiptDocument, ReceiptItemDocument } from "../types/receipt";

const db = admin.firestore();

/**
 * Cloud Function triggered when an image is uploaded to Firebase Storage.
 * Path convention: receipts/{userId}/{filename}
 *
 * Flow:
 * 1. Validate file is an image
 * 2. Create initial Firestore receipt document (status: processing)
 * 3. Send image to Vision API for OCR
 * 4. Parse OCR text into structured data
 * 5. Save structured data + line items to Firestore
 * 6. Update status to completed
 */
export const onReceiptUploaded = functions
  .region("europe-west2") // London region for UK users
  .runWith({
    memory: "512MB",
    timeoutSeconds: 120,
  })
  .storage.object()
  .onFinalize(async (object) => {
    const filePath = object.name;
    const contentType = object.contentType;
    const bucket = object.bucket;

    if (!filePath) {
      functions.logger.error("No file path in storage event");
      return;
    }

    // Only process files in the receipts/ directory
    if (!filePath.startsWith("receipts/")) {
      functions.logger.info("Ignoring non-receipt upload", { filePath });
      return;
    }

    if (!isImageFile(contentType)) {
      functions.logger.warn("Uploaded file is not an image", { filePath, contentType });
      return;
    }

    const userId = extractUserIdFromPath(filePath);
    if (!userId) return;

    const receiptId = uuidv4();

    functions.logger.info("Processing receipt upload", {
      receiptId,
      userId,
      filePath,
    });

    // Step 1: Create initial receipt document
    const imageUrl = await getSignedUrl(filePath);

    const initialDoc: ReceiptDocument = {
      userId,
      imageUrl,
      storagePath: filePath,
      thumbnailUrl: null,
      status: "processing",
      errorMessage: null,
      storeName: null,
      storeAddress: null,
      storePhone: null,
      date: null,
      time: null,
      subtotal: null,
      tax: null,
      total: null,
      paymentMethod: null,
      currency: "GBP",
      rawText: null,
      confidence: 0,
      itemCount: 0,
      createdAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
      processedAt: null,
    };

    const receiptRef = db
      .collection("users")
      .doc(userId)
      .collection("receipts")
      .doc(receiptId);

    await receiptRef.set(initialDoc);

    try {
      // Step 2: OCR
      const ocrResult = await extractTextFromImage(bucket, filePath);

      if (!ocrResult.fullText) {
        await receiptRef.update({
          status: "failed",
          errorMessage: "No text could be extracted from the image. Please try a clearer photo.",
          updatedAt: admin.firestore.Timestamp.now(),
        });
        return;
      }

      // Step 3: Parse
      const parsed = parseReceiptText(ocrResult.fullText, ocrResult.confidence);

      // Step 4: Save line items as subcollection
      const batch = db.batch();

      parsed.lineItems.forEach((item, index) => {
        const itemRef = receiptRef.collection("items").doc();
        const itemDoc: ReceiptItemDocument = {
          receiptId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          category: null,
          barcode: null,
          orderIndex: index,
        };
        batch.set(itemRef, itemDoc);
      });

      // Step 5: Update receipt document with parsed data
      batch.update(receiptRef, {
        status: "completed",
        errorMessage: null,
        storeName: parsed.storeName,
        storeAddress: parsed.storeAddress,
        storePhone: parsed.storePhone,
        date: parsed.date,
        time: parsed.time,
        subtotal: parsed.subtotal,
        tax: parsed.tax,
        total: parsed.total,
        paymentMethod: parsed.paymentMethod,
        currency: parsed.currency,
        rawText: parsed.rawText,
        confidence: parsed.confidence,
        itemCount: parsed.lineItems.length,
        updatedAt: admin.firestore.Timestamp.now(),
        processedAt: admin.firestore.Timestamp.now(),
      });

      await batch.commit();

      functions.logger.info("Receipt processed successfully", {
        receiptId,
        storeName: parsed.storeName,
        total: parsed.total,
        itemCount: parsed.lineItems.length,
      });
    } catch (error) {
      functions.logger.error("Receipt processing failed", {
        receiptId,
        error: error instanceof Error ? error.message : String(error),
      });

      await receiptRef.update({
        status: "failed",
        errorMessage:
          error instanceof Error
            ? `Processing failed: ${error.message}`
            : "An unexpected error occurred during processing.",
        updatedAt: admin.firestore.Timestamp.now(),
      });
    }
  });
