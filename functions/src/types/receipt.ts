import { firestore } from "firebase-admin";

export interface LineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface ParsedReceipt {
  storeName: string | null;
  storeAddress: string | null;
  storePhone: string | null;
  date: string | null;
  time: string | null;
  lineItems: LineItem[];
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  paymentMethod: string | null;
  currency: string;
  rawText: string;
  confidence: number;
}

export interface ReceiptDocument {
  userId: string;
  imageUrl: string;
  storagePath: string;
  thumbnailUrl: string | null;
  status: "processing" | "completed" | "failed";
  errorMessage: string | null;
  storeName: string | null;
  storeAddress: string | null;
  storePhone: string | null;
  date: string | null;
  time: string | null;
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  paymentMethod: string | null;
  currency: string;
  rawText: string | null;
  confidence: number;
  itemCount: number;
  createdAt: firestore.Timestamp;
  updatedAt: firestore.Timestamp;
  processedAt: firestore.Timestamp | null;
}

export interface ReceiptItemDocument {
  receiptId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  category: string | null;
  barcode: string | null;
  orderIndex: number;
}
