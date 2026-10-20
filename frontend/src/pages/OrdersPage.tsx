import { Link } from "react-router-dom";
import { ordersApi } from "../api/orders";
import { formatPrice } from "../lib/format";
import { Badge } from "../components/ui/Badge";
import { PayNowButton } from "../components/payment/PayNowButton";
import { PaymentStatusBadge } from "../components/payment/PaymentStatusBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/ErrorState";
import { useQuery } from "@tanstack/react-query";
import { usePageTitle } from "../hooks/usePageTitle";

const getStatusBadge = (status: string) => {
  const variants: Record<string, "default" | "accent" | "success" | "warning" | "danger" | "outline"> = {
    pending: "warning",
    confirmed: "accent",
    shipped: "default",
    delivered: "success",
    cancelled: "danger",
  };
  return (
    <Badge variant={variants[status] || "default"} size="sm">
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
};

export function OrdersPage() {
  usePageTitle("My Orders");
  const { data: ordersResponse, isLoading, error } = useQuery({
    queryKey: ["orders"],
    queryFn: () => ordersApi.getOrders().then((r) => r.data),
  });

  const orders = ordersResponse?.results || [];

  if (isLoading) {
    return (
      <div className="container-main py-12 lg:py-16">
        <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">My Orders</h1>
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} variant="card" className="p-6" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-main py-12 lg:py-16">
        <ErrorState
          title="Failed to load orders"
          message="Something went wrong while fetching your orders. Please try again."
          onRetry={() => window.location.reload()}
          retryLabel="Try Again"
        />
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">My Orders</h1>

      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="When you place an order, it will appear here with all the details."
          image="orders"
          action={{ label: "Start Shopping", onClick: () => window.location.href = "/shop" }}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="p-6 bg-white border border-border rounded-xl hover:bg-muted-light transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-accent-light text-accent flex items-center justify-center font-medium">
                    #{order.id}
                  </div>
                  <div>
                    <Link to={`/orders/${order.id}`} className="font-medium text-text hover:text-accent">
                      Order #{order.id}
                    </Link>
                    <p className="text-sm text-muted">{new Date(order.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 sm:ml-auto">
                  <span className="font-medium text-text">{formatPrice(order.total)}</span>
                  <PaymentStatusBadge status={order.payment_status} />
                  {getStatusBadge(order.status)}
                  <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
              {order.payment_status === "pending" && order.status !== "cancelled" && (
                <div className="mt-4 pt-4 border-t border-border">
                  <PayNowButton orderId={order.id} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}