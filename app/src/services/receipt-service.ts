import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  deleteDoc,
  getDoc,
  getDocs,
  Unsubscribe,
} from "firebase/firestore";
import { ref, uploadBytesResumable, UploadTask } from "firebase/storage";
import { httpsCallable } from "firebase/functions";
import { db, storage, functions } from "../config/firebase";
import { Receipt, ReceiptItem } from "../types/receipt";

/**
 * Subscribe to real-time receipt updates for a user.
 * Returns an unsubscribe function.
 */
export function subscribeToReceipts(
  userId: string,
  onData: (receipts: Receipt[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const receiptsRef = collection(db, "users", userId, "receipts");
  const q = query(receiptsRef, orderBy("createdAt", "desc"));

  return onSnapshot(
    q,
    (snapshot) => {
      const receipts: Receipt[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Receipt[];
      onData(receipts);
    },
    onError
  );
}

/**
 * Get a single receipt by ID.
 */
export async function getReceipt(
  userId: string,
  receiptId: string
): Promise<Receipt | null> {
  const receiptRef = doc(db, "users", userId, "receipts", receiptId);
  const snapshot = await getDoc(receiptRef);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as Receipt;
}

/**
 * Subscribe to real-time updates for a single receipt.
 */
export function subscribeToReceipt(
  userId: string,
  receiptId: string,
  onData: (receipt: Receipt | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const receiptRef = doc(db, "users", userId, "receipts", receiptId);
  return onSnapshot(
    receiptRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData({ id: snapshot.id, ...snapshot.data() } as Receipt);
    },
    onError
  );
}

/**
 * Get line items for a receipt.
 */
export async function getReceiptItems(
  userId: string,
  receiptId: string
): Promise<ReceiptItem[]> {
  const itemsRef = collection(
    db,
    "users",
    userId,
    "receipts",
    receiptId,
    "items"
  );
  const q = query(itemsRef, orderBy("orderIndex", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as ReceiptItem[];
}

/**
 * Upload a receipt image to Firebase Storage.
 * Returns the upload task for progress tracking.
 */
export function uploadReceiptImage(
  userId: string,
  imageUri: string,
  fileName: string
): { uploadTask: UploadTask; storagePath: string } {
  const storagePath = `receipts/${userId}/${Date.now()}_${fileName}`;
  const storageRef = ref(storage, storagePath);

  // Convert URI to blob for upload
  const uploadTask = uploadBytesResumable(storageRef, "" as unknown as Blob);

  return { uploadTask, storagePath };
}

/**
 * Upload receipt image from a blob/file.
 */
export async function uploadReceiptBlob(
  userId: string,
  blob: Blob,
  fileName: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  const storagePath = `receipts/${userId}/${Date.now()}_${fileName}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const metadata = { contentType: blob.type || "image/jpeg" };
    const uploadTask = uploadBytesResumable(storageRef, blob, metadata);

    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress =
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        onProgress?.(progress);
      },
      reject,
      () => resolve(storagePath)
    );
  });
}

/**
 * Delete a receipt and all associated data.
 * The Cloud Function will handle storage cleanup.
 */
export async function deleteReceipt(
  userId: string,
  receiptId: string
): Promise<void> {
  const receiptRef = doc(db, "users", userId, "receipts", receiptId);
  await deleteDoc(receiptRef);
}

/**
 * Trigger reprocessing of a failed receipt.
 */
export async function reprocessReceipt(
  receiptId: string
): Promise<{ success: boolean; error?: string }> {
  const reprocess = httpsCallable<
    { receiptId: string },
    { success: boolean; error?: string }
  >(functions, "reprocessReceipt");

  const result = await reprocess({ receiptId });
  return result.data;
}
