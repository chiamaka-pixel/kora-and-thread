import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ordersApi } from "../../api/orders";
import { resumePaystackTransaction } from "../../lib/paystack";
import { Button } from "../ui/Button";

export function PayNowButton({ orderId }: { orderId: number }) {
  const [isPaying, setIsPaying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();

  async function refreshOrder() {
    await queryClient.invalidateQueries({ queryKey: ["orders"] });
    await queryClient.invalidateQueries({ queryKey: ["order", orderId] });
  }

  async function startPayment() {
    if (isPaying) return;
    setIsPaying(true);
    setMessage(null);
    try {
      const response = await ordersApi.initializePayment(orderId);
      const accessCode = response.data.paystack?.access_code;

      if (!accessCode) {
        // No public key configured: the backend settles the payment itself
        // (demo mode) — just re-check the order status.
        await ordersApi.verifyPayment(orderId).catch(() => undefined);
        await refreshOrder();
        const after = await ordersApi.getOrder(orderId);
        setIsPaying(false);
        setMessage(
          after.data.payment_status === "paid"
            ? "Payment completed."
            : "Payment could not be confirmed yet."
        );
        return;
      }

      resumePaystackTransaction(accessCode, {
        onSuccess: async () => {
          await ordersApi.verifyPayment(orderId).catch(() => undefined);
          await refreshOrder();
          setIsPaying(false);
          setMessage("Payment received. Thank you!");
        },
        onCancel: async () => {
          setIsPaying(false);
          setMessage("Payment window closed — you can try again anytime.");
        },
        onError: async () => {
          setIsPaying(false);
          setMessage("Payment failed. Please try again or contact support.");
        },
      });
    } catch {
      setIsPaying(false);
      setMessage("Could not start payment. Please try again.");
    }
  }

  const isDemoMode = !import.meta.env.VITE_PAYSTACK_PUBLIC_KEY;

  return (
    <div>
      <Button
        variant="outline"
        size="sm"
        onClick={startPayment}
        disabled={isPaying}
        loading={isPaying}
      >
        {isDemoMode ? "Complete demo payment" : "Pay now"}
      </Button>
      {message && (
        <p
          role="status"
          aria-live="polite"
          className="mt-2 text-xs text-muted leading-relaxed"
        >
          {message}
        </p>
      )}
    </div>
  );
}
