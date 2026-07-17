import { useState, useEffect } from "react";
import { Receipt, ReceiptItem } from "../types/receipt";
import {
  subscribeToReceipt,
  getReceiptItems,
} from "../services/receipt-service";

interface ReceiptDetailState {
  receipt: Receipt | null;
  items: ReceiptItem[];
  loading: boolean;
  error: string | null;
}

export function useReceiptDetail(
  userId: string | undefined,
  receiptId: string
) {
  const [state, setState] = useState<ReceiptDetailState>({
    receipt: null,
    items: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!userId) return;

    const unsubscribe = subscribeToReceipt(
      userId,
      receiptId,
      async (receipt) => {
        if (!receipt) {
          setState({
            receipt: null,
            items: [],
            loading: false,
            error: "Receipt not found",
          });
          return;
        }

        // Load items when receipt is completed
        let items: ReceiptItem[] = [];
        if (receipt.status === "completed") {
          try {
            items = await getReceiptItems(userId, receiptId);
          } catch (error) {
            console.error("Failed to load receipt items:", error);
          }
        }

        setState({ receipt, items, loading: false, error: null });
      },
      (error) => {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: error.message,
        }));
      }
    );

    return unsubscribe;
  }, [userId, receiptId]);

  return state;
}
