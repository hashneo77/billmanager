import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

const db = admin.firestore();

/**
 * When a receipt document is deleted, clean up:
 * - Line items subcollection
 * - Storage image file
 */
export const deleteReceiptData = functions
  .region("europe-west2")
  .firestore.document("users/{userId}/receipts/{receiptId}")
  .onDelete(async (snapshot, context) => {
    const { userId, receiptId } = context.params;
    const data = snapshot.data();

    functions.logger.info("Cleaning up deleted receipt", { userId, receiptId });

    // Delete line items subcollection
    const itemsSnapshot = await db
      .collection("users")
      .doc(userId)
      .collection("receipts")
      .doc(receiptId)
      .collection("items")
      .get();

    if (!itemsSnapshot.empty) {
      const batch = db.batch();
      itemsSnapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
      functions.logger.info("Deleted line items", {
        count: itemsSnapshot.size,
      });
    }

    // Delete storage file
    if (data?.storagePath) {
      try {
        await admin.storage().bucket().file(data.storagePath).delete();
        functions.logger.info("Deleted storage file", {
          path: data.storagePath,
        });
      } catch (error) {
        functions.logger.warn("Could not delete storage file", {
          path: data.storagePath,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  });
