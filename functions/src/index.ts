import * as admin from "firebase-admin";

admin.initializeApp();

export { onReceiptUploaded } from "./triggers/on-receipt-uploaded";
export { deleteReceiptData } from "./triggers/on-receipt-deleted";
export { reprocessReceipt } from "./triggers/reprocess-receipt";
