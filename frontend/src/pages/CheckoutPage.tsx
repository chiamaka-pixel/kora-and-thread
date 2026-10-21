import { useState } from "react";
import { isAxiosError } from "axios";
import { Link, useNavigate } from "react-router-dom";
import { ordersApi } from "../api/orders";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { formatPrice } from "../lib/format";
import { resumePaystackTransaction } from "../lib/paystack";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { ErrorState } from "../components/ui/ErrorState";
import { usePageTitle } from "../hooks/usePageTitle";

const NIGERIAN_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe",
  "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau",
  "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"
];

const FIELD_ERROR_LABELS: Record<string, string> = {
  shipping_address: "Please enter your address",
  shipping_city: "Please enter your city",
  shipping_postal_code: "Please enter your postal code",
  shipping_name: "Please enter your full name",
  shipping_email: "Please enter a valid email address",
  shipping_phone: "Please enter a valid phone number",
  shipping_state: "Please select your state",
};

function firstMessage(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "string") {
    return value[0];
  }
  return null;
}

function parseCheckoutError(err: unknown): {
  fieldErrors: Partial<Record<string, string>>;
  message: string;
} {
  if (isAxiosError(err)) {
    const data: unknown = err.response?.data;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const fieldErrors: Partial<Record<string, string>> = {};
      let message = null;
      const otherMessages: string[] = [];
      for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
        const first = firstMessage(value);
        if (!first) continue;
        if (key === "detail" || key === "non_field_errors") {
          message = message ?? first;
          continue;
        }
        if (FIELD_ERROR_LABELS[key]) {
          fieldErrors[key] = FIELD_ERROR_LABELS[key];
        } else {
          otherMessages.push(first);
        }
      }
      if (Object.keys(fieldErrors).length > 0 || message || otherMessages.length > 0) {
        return {
          fieldErrors,
          message: message ?? otherMessages[0] ?? "Please fix the highlighted fields.",
        };
      }
    }
  }
  return {
    fieldErrors: {},
    message: "Checkout failed. Please try again.",
  };
}

export function CheckoutPage() {
  usePageTitle("Checkout");
  const { cart, subtotal, isLoading: cartLoading, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [closedNotice, setClosedNotice] = useState<string | null>(null);
  const [closedOrderId, setClosedOrderId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    shipping_name: user?.first_name && user?.last_name ? `${user.first_name} ${user.last_name}` : "",
    shipping_email: user?.email || "",
    shipping_phone: user?.phone || "",
    shipping_address: "",
    shipping_city: "",
    shipping_state: "Lagos",
    shipping_postal_code: "",
    shipping_country: "Nigeria",
  });

  const hasPaystackKey = Boolean(import.meta.env.VITE_PAYSTACK_PUBLIC_KEY);

  const shippingCost = subtotal >= 50000 ? 0 : 2500;
  const total = subtotal + shippingCost;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setFieldErrors({});
    setClosedNotice(null);
    setClosedOrderId(null);
    setIsSubmitting(true);

    try {
      const response = await ordersApi.checkout(formData);
      const checkoutData = response.data;
      const orderId = checkoutData.id;
      // The order (and its reserved stock) now exists either way.
      clearCart();

      if (!checkoutData.paystack?.access_code) {
        // Mock mode (no keys configured) or initialization fell back:
        // jump straight to the order page, as before.
        sessionStorage.setItem("just_placed_order", String(orderId));
        navigate(`/order/${orderId}`);
        return;
      }

      const accessCode = checkoutData.paystack.access_code;
      const wasClosed = await new Promise<boolean>((resolve) => {
        resumePaystackTransaction(accessCode, {
          onSuccess: () => resolve(false),
          onCancel: () => resolve(true),
          onError: () => resolve(true),
        });
      });

      if (wasClosed) {
        setIsSubmitting(false);
        setClosedOrderId(orderId);
        setClosedNotice(
          "Payment window was closed before completing. Your order is saved — you can pay for it from My Orders."
        );
        return;
      }

      const verifyResponse = await ordersApi.verifyPayment(orderId);
      if (verifyResponse.data.payment_status === "paid" || verifyResponse.data.verification?.status === "success") {
        sessionStorage.setItem("just_placed_order", String(orderId));
        navigate(`/order/${orderId}`);
        return;
      }

      setIsSubmitting(false);
      setClosedOrderId(orderId);
      setClosedNotice(
        "Your payment could not be confirmed. Your order is saved — you can pay or check it from My Orders."
      );
    } catch (err: unknown) {
      const { fieldErrors: errors, message } = parseCheckoutError(err);
      setFieldErrors(errors);
      setError(message);
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  if (cartLoading) {
    return (
      <div className="container-main py-16 lg:py-24 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-main py-16 lg:py-24">
        <ErrorState
          title="Cart is empty"
          message="Add some products to your cart before checking out."
          onRetry={() => navigate("/shop")}
          retryLabel="Continue Shopping"
        />
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">Checkout</h1>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-2 gap-8" noValidate>
        <div className="space-y-6">
          <section className="bg-white border border-border rounded-xl p-6">
            <h2 className="font-serif font-medium text-xl text-text mb-6">Contact Information</h2>
            <Input
              label="Email"
              name="shipping_email"
              type="email"
              value={formData.shipping_email}
              onChange={handleChange}
              error={fieldErrors.shipping_email}
              required
              autoComplete="email"
            />
          </section>

          <section className="bg-white border border-border rounded-xl p-6">
            <h2 className="font-serif font-medium text-xl text-text mb-6">Shipping Address</h2>
            <div className="space-y-4">
              <Input
                label="Full Name"
                name="shipping_name"
                value={formData.shipping_name}
                onChange={handleChange}
                error={fieldErrors.shipping_name}
                required
                autoComplete="name"
              />
              <Input
                label="Phone Number"
                name="shipping_phone"
                type="tel"
                value={formData.shipping_phone}
                onChange={handleChange}
                error={fieldErrors.shipping_phone}
                autoComplete="tel"
              />
              <Input
                label="Address"
                name="shipping_address"
                value={formData.shipping_address}
                onChange={handleChange}
                error={fieldErrors.shipping_address}
                required
                autoComplete="street-address"
                helperText="Street address, apartment, building"
              />
              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label="City"
                  name="shipping_city"
                  value={formData.shipping_city}
                  onChange={handleChange}
                  error={fieldErrors.shipping_city}
                  required
                  autoComplete="address-level2"
                />
                <div>
                  <label htmlFor="shipping_state" className="block text-sm font-medium text-text mb-1.5">
                    State
                  </label>
                  <select
                    id="shipping_state"
                    name="shipping_state"
                    value={formData.shipping_state}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 text-base bg-white border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
                    autoComplete="address-level1"
                  >
                    {NIGERIAN_STATES.map((state) => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>
              </div>
              <Input
                label="Postal Code"
                name="shipping_postal_code"
                value={formData.shipping_postal_code}
                onChange={handleChange}
                error={fieldErrors.shipping_postal_code}
                required
                autoComplete="postal-code"
              />
              <input type="hidden" name="shipping_country" value={formData.shipping_country} readOnly />
            </div>
          </section>
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 space-y-6">
            <section className="bg-white border border-border rounded-xl p-6">
              <h2 className="font-serif font-medium text-xl text-text mb-6">Order Summary</h2>

              <div className="space-y-3 mb-4">
                {cart.items.slice(0, 3).map((item: any) => (
                  <div key={item.id} className="flex gap-3">
                    <img
                      src={item.image || "/images/placeholder.jpg"}
                      alt={item.product_name}
                      width={60}
                      height={80}
                      className="w-[60px] h-20 object-cover rounded-lg flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{item.product_name}</p>
                      <p className="text-xs text-muted">{item.size} • {item.color}</p>
                      <p className="text-sm font-medium text-text">{formatPrice(item.line_total)}</p>
                    </div>
                    <span className="text-sm text-muted">×{item.quantity}</span>
                  </div>
                ))}
                {cart.items.length > 3 && (
                  <p className="text-sm text-muted text-center">+{cart.items.length - 3} more items</p>
                )}
              </div>

              <dl className="space-y-2 text-sm border-t border-border pt-4">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-medium text-text">{formatPrice(subtotal.toFixed(2))}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Shipping</dt>
                  <dd className="font-medium text-text">
                    {shippingCost === 0 ? (
                      <span className="text-accent">Free</span>
                    ) : (
                      formatPrice(shippingCost.toFixed(2))
                    )}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-border pt-4">
                <div className="flex justify-between text-lg font-medium">
                  <dt>Total</dt>
                  <dd>{formatPrice(total.toFixed(2))}</dd>
                </div>
              </div>
            </section>

            <section className="bg-white border border-border rounded-xl p-6">
              <h2 className="font-serif font-medium text-xl text-text mb-4">Payment</h2>
              {hasPaystackKey ? (
                <p className="text-sm text-muted">
                  You'll pay safely with <strong>Paystack</strong> — choose card,
                  bank transfer, or USSD in Paystack's secure popup after you
                  place the order.
                </p>
              ) : (
                <p className="text-sm text-muted p-4 bg-muted-light rounded-lg">
                  Checkout is in demo mode — no real payment is taken.
                </p>
              )}
            </section>

            {closedNotice && (
              <div
                className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm space-y-3"
                role="status"
              >
                <p>{closedNotice}</p>
                {closedOrderId && (
                  <Link to="/orders" className="font-medium underline underline-offset-2 block">
                    Go to My Orders
                  </Link>
                )}
              </div>
            )}

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm" role="alert">
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="xl"
              disabled={isSubmitting}
              loading={isSubmitting}
            >
              {isSubmitting
                ? hasPaystackKey
                  ? "Waiting for payment..."
                  : "Placing order..."
                : hasPaystackKey
                ? "Pay with Paystack"
                : "Place Order"}
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
}