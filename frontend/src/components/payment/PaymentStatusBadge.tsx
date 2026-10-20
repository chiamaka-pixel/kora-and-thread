import { Badge } from "../ui/Badge";
import type { PaymentStatus } from "../../types/api";

const VARIANTS: Record<PaymentStatus, { label: string; variant: "success" | "warning" | "danger" }> = {
  paid: { label: "Paid", variant: "success" },
  pending: { label: "Awaiting payment", variant: "warning" },
  failed: { label: "Payment failed", variant: "danger" },
};

export function PaymentStatusBadge({
  status,
  size = "sm",
}: {
  status: PaymentStatus;
  size?: "sm" | "md";
}) {
  const entry = VARIANTS[status] ?? VARIANTS.pending;
  return (
    <Badge variant={entry.variant} size={size}>
      {entry.label}
    </Badge>
  );
}
