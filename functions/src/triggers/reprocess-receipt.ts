import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { extractTextFromImage } from "../ocr/vision-client";
import { parseReceiptText } from "../parsing/receipt-parser";

const db = admin.firestore();

/**
 * Callable function to re-process a receipt that failed or needs re-parsing.
 * Called from the app when user taps "Retry" on a failed receipt.
 */
export const reprocessReceipt = functions
  .region("europe-west2")
  .runWith({ memory: "512MB", timeoutSeconds: 120 })
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Must be signed in to reprocess receipts."
      );
    }

    const { receiptId } = data;
    if (!receiptId || typeof receiptId !== "string") {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "receiptId is required."
      );
    }

    const userId = context.auth.uid;
    const receiptRef = db
      .collection("users")
      .doc(userId)
      .collection("receipts")
      .doc(receiptId);

    const receiptSnap = await receiptRef.get();
    if (!receiptSnap.exists) {
      throw new functions.https.HttpsError("not-found", "Receipt not found.");
    }

    const receiptData = receiptSnap.data()!;

    // Verify ownership
    if (receiptData.userId !== userId) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "You do not own this receipt."
      );
    }

    await receiptRef.update({
      status: "processing",
      errorMessage: null,
      updatedAt: admin.firestore.Timestamp.now(),
    });

    try {
      const bucket = admin.storage().bucket();
      const bucketName = bucket.name;
      const ocrResult = await extractTextFromImage(
        bucketName,
        receiptData.storagePath
      );

      if (!ocrResult.fullText) {
        await receiptRef.update({
          status: "failed",
          errorMessage: "No text could be extracted. Try uploading a clearer photo.",
          updatedAt: admin.firestore.Timestamp.now(),
        });
        return { success: false, error: "No text extracted" };
      }

      const parsed = parseReceiptText(ocrResult.fullText, ocrResult.confidence);

      // Delete old items
      const oldItems = await receiptRef.collection("items").get();
      const batch = db.batch();
      oldItems.docs.forEach((doc) => batch.delete(doc.ref));

      // Write new items
      parsed.lineItems.forEach((item, index) => {
        const itemRef = receiptRef.collection("items").doc();
        batch.set(itemRef, {
          receiptId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          category: null,
          barcode: null,
          orderIndex: index,
        });
      });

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
      return { success: true };
    } catch (error) {
      await receiptRef.update({
        status: "failed",
        errorMessage:
          error instanceof Error ? error.message : "Reprocessing failed.",
        updatedAt: admin.firestore.Timestamp.now(),
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  });
