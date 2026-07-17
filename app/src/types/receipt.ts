import { Timestamp } from "firebase/firestore";

export interface Receipt {
  id: string;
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
  createdAt: Timestamp;
  updatedAt: Timestamp;
  processedAt: Timestamp | null;
}

export interface ReceiptItem {
  id: string;
  receiptId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  category: string | null;
  barcode: string | null;
  orderIndex: number;
}

export type ReceiptStatus = Receipt["status"];
