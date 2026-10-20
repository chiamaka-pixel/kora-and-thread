declare module "@paystack/inline-js" {
  export default class PaystackPop {
    constructor(...args: unknown[]);
    /** Resumes a hosted transaction from an access code returned by the
     * backend's /transaction/initialize call. */
    resumeTransaction(
      accessCode: string,
      {
        onSuccess,
        onCancel,
        onError,
      }: {
        onSuccess?: (transaction: { reference: string }) => void;
        onCancel?: () => void;
        onError?: (error: unknown) => void;
      }
    ): void;
    /** Starts a popup directly (not used: the backend owns amounts/keys). */
    newTransaction(options: Record<string, unknown>): void;
  }
}
