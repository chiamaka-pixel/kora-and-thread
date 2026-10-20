import { Link } from "react-router-dom";
import { ordersApi } from "../api/orders";
import { formatPrice } from "../lib/format";
import { Badge } from "../components/ui/Badge";
import { PaymentStatusBadge } from "../components/payment/PaymentStatusBadge";
import { ErrorState } from "../components/ui/ErrorState";
import { Skeleton } from "../components/ui/Skeleton";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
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
    <Badge variant={variants[status] || "default"} size="md">
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
};

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  usePageTitle(id ? `Order #${id}` : "Order Details");

  const { data: order, isLoading, error } = useQuery({
    queryKey: ["order", id],
    queryFn: () => ordersApi.getOrder(Number(id!)).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="container-main py-12 lg:py-16">
        <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">Order Details</h1>
        <Skeleton variant="card" className="p-6" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container-main py-12 lg:py-16">
        <ErrorState
          title="Order not found"
          message="The order you're looking for doesn't exist."
          onRetry={() => window.history.back()}
          retryLabel="Back to Orders"
        />
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <Link to="/orders" className="text-accent hover:text-accent-hover font-medium text-sm flex items-center gap-1 mb-4">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Orders
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text">Order #{order.id}</h1>
              <p className="text-muted mt-1">Placed on {new Date(order.created_at).toLocaleDateString()}</p>
            </div>
            <div className="flex items-center gap-3">
              <PaymentStatusBadge status={order.payment_status} size="md" />
              {getStatusBadge(order.status)}
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <section className="bg-white border border-border rounded-xl p-6">
              <h2 className="font-serif font-medium text-lg text-text mb-4">Shipping Address</h2>
              <address className="text-muted not-italic space-y-1">
                <p>{order.shipping_name}</p>
                <p>{order.shipping_address}</p>
                <p>{order.shipping_city}, {order.shipping_state} {order.shipping_postal_code}</p>
                <p>{order.shipping_country}</p>
                {order.shipping_phone && <p>Phone: {order.shipping_phone}</p>}
                <p>Email: {order.shipping_email}</p>
              </address>
            </section>

            <section className="bg-white border border-border rounded-xl p-6">
              <h2 className="font-serif font-medium text-lg text-text mb-4">Order Items</h2>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex gap-4">
                    <img
                      src={item.image || "/images/placeholder.jpg"}
                      alt={item.product_name}
                      width={80}
                      height={100}
                      className="w-20 h-24 object-cover rounded-lg flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-text truncate">{item.product_name}</h3>
                      <p className="text-sm text-muted">{item.size} • {item.color}</p>
                      <p className="text-sm font-medium text-text">{formatPrice(item.unit_price)} × {item.quantity}</p>
                    </div>
                    <span className="font-medium text-text">{formatPrice(item.line_total)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-white border border-border rounded-xl p-6 space-y-6">
              <h2 className="font-serif font-medium text-lg text-text">Order Summary</h2>

              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-medium text-text">{formatPrice(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Shipping</dt>
                  <dd className="font-medium text-text">
                    {order.shipping_cost === "0" ? (
                      <span className="text-accent">Free</span>
                    ) : (
                      formatPrice(order.shipping_cost)
                    )}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-border pt-4">
                <div className="flex justify-between text-lg font-medium">
                  <dt>Total</dt>
                  <dd>{formatPrice(order.total)}</dd>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}