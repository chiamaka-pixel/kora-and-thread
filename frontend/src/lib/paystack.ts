import PaystackPop from "@paystack/inline-js";

export interface PaystackCallbacks {
  onSuccess?: (reference: string) => void;
  onCancel?: () => void;
  onError?: (error: unknown) => void;
}

/**
 * Resumes a Paystack transaction created by the backend (backend returns the
 * access code after /transaction/initialize). No payment amount, email or key
 * is ever passed from here — the access code carries it.
 */
export function resumePaystackTransaction(
  accessCode: string,
  { onSuccess, onCancel, onError }: PaystackCallbacks
): void {
  const popup = new PaystackPop();
  popup.resumeTransaction(accessCode, {
    onSuccess: (transaction) => onSuccess?.(transaction.reference),
    onCancel,
    onError,
  });
}
