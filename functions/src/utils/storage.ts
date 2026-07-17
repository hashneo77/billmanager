import * as admin from "firebase-admin";
import * as functions from "firebase-functions";
import { v4 as uuidv4 } from "uuid";

/**
 * Generates a download URL for a file in Firebase Storage
 * using a download token (no IAM signBlob permission needed).
 */
export async function getSignedUrl(storagePath: string): Promise<string> {
  const bucket = admin.storage().bucket();
  const file = bucket.file(storagePath);

  // Set a download token on the file metadata
  const uuid = uuidv4();
  await file.setMetadata({
    metadata: {
      firebaseStorageDownloadTokens: uuid,
    },
  });

  const bucketName = bucket.name;
  const encodedPath = encodeURIComponent(storagePath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodedPath}?alt=media&token=${uuid}`;
}

/**
 * Extracts userId from the storage path convention:
 * receipts/{userId}/{filename}
 */
export function extractUserIdFromPath(filePath: string): string | null {
  const parts = filePath.split("/");
  if (parts.length >= 2 && parts[0] === "receipts") {
    return parts[1];
  }
  functions.logger.error("Could not extract userId from path", { filePath });
  return null;
}

/**
 * Validates that the uploaded file is an image.
 */
export function isImageFile(contentType: string | undefined): boolean {
  if (!contentType) return false;
  return contentType.startsWith("image/");
}
