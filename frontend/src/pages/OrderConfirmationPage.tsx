import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ordersApi } from "../api/orders";
import { formatPrice } from "../lib/format";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { PaymentStatusBadge } from "../components/payment/PaymentStatusBadge";
import { Spinner } from "../components/ui/Spinner";
import { ErrorState } from "../components/ui/ErrorState";
import { useQuery } from "@tanstack/react-query";
import { usePageTitle } from "../hooks/usePageTitle";

export function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  usePageTitle(id ? `Order #${id}` : "Order Confirmation");
  const navigate = useNavigate();
  const [justPlaced, setJustPlaced] = useState(false);

  const { data: order, isLoading, error } = useQuery({
    queryKey: ["order", id],
    queryFn: () => ordersApi.getOrder(Number(id!)).then((r) => r.data),
    enabled: !!id,
  });

  useEffect(() => {
    const stored = sessionStorage.getItem("just_placed_order");
    if (stored === id) {
      setJustPlaced(true);
      sessionStorage.removeItem("just_placed_order");
    }
  }, [id]);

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

  if (isLoading) {
    return (
      <div className="container-main py-16 lg:py-24 flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container-main py-16 lg:py-24">
        <ErrorState
          title="Order not found"
          message="The order you're looking for doesn't exist."
          onRetry={() => navigate("/orders")}
          retryLabel="Back to Orders"
        />
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <div className="max-w-3xl mx-auto">
        {justPlaced && (
          <div className="mb-8 p-6 bg-green-50 border border-green-200 rounded-xl text-center animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="font-serif font-medium text-2xl text-green-800 mb-2">Order Confirmed!</h2>
            {order.payment_status === "paid" ? (
              <p className="text-green-700">Thank you for your order. We've sent a confirmation email to {order.shipping_email}.</p>
            ) : (
              <p className="text-green-700">
                Thank you for your order. It's awaiting payment — you can pay for it from{" "}
                <Link to={`/orders/${order.id}`} className="underline font-medium">
                  the order page
                </Link>
                .
              </p>
            )}
          </div>
        )}

        <div className="bg-white border border-border rounded-xl overflow-hidden">
          <div className="bg-text text-white px-6 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="font-serif font-medium text-2xl">Order #{order.id}</h1>
                <p className="text-white/80 text-sm">Placed on {new Date(order.created_at).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-3">
                <PaymentStatusBadge status={order.payment_status} size="md" />
                {getStatusBadge(order.status)}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <section>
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

            <section>
              <h2 className="font-serif font-medium text-lg text-text mb-4">Order Items</h2>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex gap-4 p-4 border border-border rounded-lg">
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

            <section className="border-t border-border pt-6">
              <h2 className="font-serif font-medium text-lg text-text mb-4">Order Summary</h2>
              <dl className="space-y-2 text-sm">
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
                <div className="flex justify-between text-lg font-medium border-t border-border pt-2">
                  <dt>Total</dt>
                  <dd>{formatPrice(order.total)}</dd>
                </div>
              </dl>
            </section>
          </div>
        </div>

        <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
          <Link to="/orders">
            <Button variant="outline" size="lg">View All Orders</Button>
          </Link>
          <Link to="/shop">
            <Button variant="primary" size="lg">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}