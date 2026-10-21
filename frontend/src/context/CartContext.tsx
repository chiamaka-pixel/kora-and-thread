import { createContext, useContext, useEffect, useState, type ReactNode, useCallback } from "react";
import { cartApi } from "@api/cart";
import { useAuth } from "@context/AuthContext";
import { backendErrorMessage } from "../lib/httpError";
import type { Cart, CartItem } from "@app-types/api";

interface CartContextType {
  cart: Cart | null;
  itemCount: number;
  subtotal: number;
  isLoading: boolean;
  error: string | null;
  fetchCart: () => Promise<void>;
  addItem: (variantId: number, quantity?: number) => Promise<void>;
  updateItem: (itemId: number, quantity: number) => Promise<{ success: boolean; error?: string }>;
  removeItem: (itemId: number) => Promise<{ success: boolean; error?: string }>;
  clearCart: () => void;
  mergeGuestCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | null>(null);

const GUEST_CART_KEY = "guest_cart";

function getGuestCart(): CartItem[] {
  try {
    const stored = localStorage.getItem(GUEST_CART_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function setGuestCart(items: CartItem[]) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

function clearGuestCart() {
  localStorage.removeItem(GUEST_CART_KEY);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isAuthenticated } = useAuth();

  const itemCount = cart?.total_items || 0;
  const subtotal = cart ? parseFloat(cart.subtotal) : 0;

  const fetchCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(null);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await cartApi.getCart();
      setCart(response.data);
    } catch (err: unknown) {
      const errorMessage = backendErrorMessage(err, "Failed to fetch your cart. Please try again.");
      setError(errorMessage);
      setCart(null);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addItem = async (variantId: number, quantity = 1) => {
    if (isAuthenticated) {
      setIsLoading(true);
      setError(null);
      try {
        const response = await cartApi.addItem({ variant: variantId, quantity });
        setCart(response.data);
      } catch (err: unknown) {
        const errorMessage = backendErrorMessage(err, "Failed to add item to cart. Please try again.");
        setError(errorMessage);
        throw err;
      } finally {
        setIsLoading(false);
      }
    } else {
      const guestCart = getGuestCart();
      const existingIndex = guestCart.findIndex((item) => item.variant === variantId);
      if (existingIndex >= 0) {
        guestCart[existingIndex].quantity += quantity;
      } else {
        guestCart.push({ id: Date.now(), variant: variantId, quantity, product_name: "", product_slug: "", size: "", color: "", unit_price: "0", line_total: "0", stock_quantity: 0, image: null });
      }
      setGuestCart(guestCart);
    }
  };

  const updateItem = async (itemId: number, quantity: number) => {
    if (isAuthenticated) {
      setIsLoading(true);
      setError(null);
      try {
        const response = await cartApi.updateItem(itemId, { quantity });
        setCart(response.data);
        return { success: true };
      } catch (err: unknown) {
        const errorMessage = backendErrorMessage(err, "Failed to update your cart. Please try again.");
        setError(errorMessage);
        return { success: false, error: errorMessage };
      } finally {
        setIsLoading(false);
      }
    } else {
      const guestCart = getGuestCart();
      const item = guestCart.find((i) => i.id === itemId);
      if (item) {
        item.quantity = quantity;
        setGuestCart(guestCart);
      }
      return { success: true };
    }
  };

  const removeItem = async (itemId: number) => {
    if (isAuthenticated) {
      setIsLoading(true);
      setError(null);
      try {
        const response = await cartApi.removeItem(itemId);
        setCart(response.data);
        return { success: true };
      } catch (err: unknown) {
        const errorMessage = backendErrorMessage(err, "Failed to remove the item. Please try again.");
        setError(errorMessage);
        return { success: false, error: errorMessage };
      } finally {
        setIsLoading(false);
      }
    } else {
      const guestCart = getGuestCart().filter((item) => item.id !== itemId);
      setGuestCart(guestCart);
      return { success: true };
    }
  };

  const clearCart = () => {
    setCart(null);
    clearGuestCart();
  };

  const mergeGuestCart = async () => {
    if (!isAuthenticated) return;

    const guestCart = getGuestCart();
    if (guestCart.length === 0) return;

    setIsLoading(true);
    setError(null);

    for (const item of guestCart) {
      try {
        await cartApi.addItem({ variant: item.variant, quantity: item.quantity });
      } catch (err) {
        console.warn("Failed to merge guest cart item:", item, err);
      }
    }

    clearGuestCart();
    await fetchCart();
    setIsLoading(false);
  };

  useEffect(() => {
    if (isAuthenticated) {
      mergeGuestCart();
    }
  }, [isAuthenticated]);

  return (
    <CartContext.Provider
      value={{
        cart,
        itemCount,
        subtotal,
        isLoading,
        error,
        fetchCart,
        addItem,
        updateItem,
        removeItem,
        clearCart,
        mergeGuestCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}