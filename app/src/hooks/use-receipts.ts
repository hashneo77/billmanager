import { useState, useEffect } from "react";
import { Receipt } from "../types/receipt";
import { subscribeToReceipts } from "../services/receipt-service";

interface ReceiptsState {
  receipts: Receipt[];
  loading: boolean;
  error: string | null;
}

export function useReceipts(userId: string | undefined) {
  const [state, setState] = useState<ReceiptsState>({
    receipts: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!userId) {
      setState({ receipts: [], loading: false, error: null });
      return;
    }

    setState((prev) => ({ ...prev, loading: true }));

    const unsubscribe = subscribeToReceipts(
      userId,
      (receipts) => {
        setState({ receipts, loading: false, error: null });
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
  }, [userId]);

  return state;
}
