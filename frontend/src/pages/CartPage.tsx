import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatPrice } from "../lib/format";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { useCart } from "../context/CartContext";
import { cn } from "../lib/utils";
import type { CartItem } from "../types/api";
import { usePageTitle } from "../hooks/usePageTitle";

export function CartPage() {
  usePageTitle("Your Cart");
  const { cart, itemCount, subtotal, isLoading, updateItem, removeItem, error } = useCart();
  const navigate = useNavigate();
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const shippingCost = subtotal >= 50000 ? 0 : 2500;
  const total = subtotal + shippingCost;

  const handleQuantityChange = async (item: CartItem, newQuantity: number) => {
    if (newQuantity < 1 || newQuantity > item.stock_quantity) return;
    setUpdatingId(item.id);
    try {
      const result = await updateItem(item.id, newQuantity);
      if (!result.success) {
        alert(result.error || "Failed to update quantity");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemove = async (itemId: number) => {
    if (!confirm("Remove this item from your cart?")) return;
    setDeletingId(itemId);
    try {
      const result = await removeItem(itemId);
      if (!result.success) {
        alert(result.error || "Failed to remove item");
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="container-main py-12 lg:py-16">
        <div className="animate-pulse space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-4 p-4 border border-border rounded-xl bg-white">
              <div className="w-24 h-32 bg-muted-light rounded-lg flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-muted-light rounded w-3/4" />
                <div className="h-4 bg-muted-light rounded w-1/2" />
                <div className="h-4 bg-muted-light rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-main py-16 lg:py-24">
        <EmptyState
          title="Your cart is empty"
          description="Looks like you haven't added anything yet. Start exploring our collection."
          image="cart"
          action={{ label: "Continue Shopping", onClick: () => navigate("/shop") }}
        />
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">Shopping Cart</h1>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm" role="alert">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cart.items.map((item: CartItem) => (
            <article
              key={item.id}
              className={cn(
                "flex gap-4 p-4 border border-border rounded-xl bg-white transition-all duration-200",
                updatingId === item.id && "opacity-50"
              )}
            >
              <Link
                to={`/shop/${item.product_slug}`}
                className="relative w-24 h-32 flex-shrink-0 rounded-lg overflow-hidden"
                aria-label={`View ${item.product_name}`}
              >
                <img
                  src={item.image || "/images/placeholder.jpg"}
                  alt={item.product_name}
                  width={96}
                  height={128}
                  className="w-full h-full object-cover object-center"
                  loading="lazy"
                />
              </Link>
              <div className="flex-1 min-w-0">
                <Link to={`/shop/${item.product_slug}`} className="block">
                  <h2 className="font-medium text-text truncate">{item.product_name}</h2>
                </Link>
                <div className="flex flex-wrap gap-2 text-sm text-muted mt-1">
                  <span>{item.size}</span>
                  <span>•</span>
                  <span>{item.color}</span>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-text">{formatPrice(item.unit_price)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleQuantityChange(item, item.quantity - 1)}
                      disabled={item.quantity <= 1 || updatingId === item.id}
                      className="w-11 h-11 sm:w-8 sm:h-8 flex items-center justify-center border border-border rounded-lg hover:bg-muted-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                      </svg>
                    </button>
                    <span className="w-10 text-center font-medium">{updatingId === item.id ? "..." : item.quantity}</span>
                    <button
                      onClick={() => handleQuantityChange(item, item.quantity + 1)}
                      disabled={item.quantity >= item.stock_quantity || updatingId === item.id}
                      className="w-11 h-11 sm:w-8 sm:h-8 flex items-center justify-center border border-border rounded-lg hover:bg-muted-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label="Increase quantity"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16M4 12h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="font-medium text-text">{formatPrice(item.line_total)}</span>
                <button
                  onClick={() => handleRemove(item.id)}
                  disabled={deletingId === item.id}
                  className="text-sm text-muted hover:text-red-600 transition-colors disabled:opacity-50 p-2 -m-2"
                >
                  {deletingId === item.id ? "Removing..." : "Remove"}
                </button>
                {item.quantity >= item.stock_quantity && item.stock_quantity > 0 && (
                  <span className="text-xs text-accent font-medium">Max stock reached</span>
                )}
              </div>
            </article>
          ))}
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 bg-white border border-border rounded-xl p-6 space-y-6">
            <h2 className="font-serif font-medium text-xl text-text">Order Summary</h2>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal ({itemCount} items)</dt>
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
              {subtotal < 50000 && (
                <dd className="text-xs text-accent text-center col-span-2">
                  Add {formatPrice((50000 - subtotal).toFixed(2))} more for free delivery
                </dd>
              )}
            </dl>

            <div className="border-t border-border pt-4">
              <div className="flex justify-between text-lg font-medium">
                <dt>Total</dt>
                <dd>{formatPrice(total.toFixed(2))}</dd>
              </div>
            </div>

            <Button
              variant="primary"
              fullWidth
              size="lg"
              onClick={() => navigate("/checkout")}
              disabled={cart.items.length === 0}
            >
              Proceed to Checkout
            </Button>

            <p className="text-xs text-center text-muted">
              Shipping and taxes calculated at checkout.
            </p>

            <Link to="/shop" className="block text-center text-sm text-accent hover:text-accent-hover font-medium mt-4">
              Continue Shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}