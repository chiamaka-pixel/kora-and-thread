import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Hamburger } from "./Hamburger";
import { Logo } from "./Logo";
import { cn } from "../../lib/utils";

const shopLinks = [
  { to: "/shop", label: "Shop All" },
  { to: "/shop?category=tops", label: "Tops" },
  { to: "/shop?category=dresses", label: "Dresses" },
  { to: "/shop?category=trousers-skirts", label: "Trousers & Skirts" },
  { to: "/shop?category=outerwear", label: "Outerwear" },
  { to: "/shop?category=accessories", label: "Accessories" },
  { to: "/about", label: "Our Story" },
];

const linkClasses = ("flex items-center px-4 py-3 min-h-[44px] " +
  "text-base font-medium rounded-lg transition-colors duration-200");

export function MobileMenu({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated, logout } = useAuth();

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    menuRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") trapFocus(e);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, onClose]);

  const trapFocus = (e: KeyboardEvent) => {
    const focusableElements = menuRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusableElements?.length) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (e.shiftKey && document.activeElement === firstElement) {
      e.preventDefault();
      lastElement.focus();
    } else if (!e.shiftKey && document.activeElement === lastElement) {
      e.preventDefault();
      firstElement.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <aside
      ref={menuRef}
      className="fixed inset-0 z-[70] flex h-full flex-col bg-bg lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Main menu"
      tabIndex={-1}
    >
      <div className="flex h-16 flex-none items-center justify-between border-b border-border px-4">
        <Logo size="md" className="pr-2" />
        <Hamburger isOpen ariaControls="mobile-menu" onClick={onClose} className="flex-none pl-2" />
      </div>

      <nav id="mobile-menu" aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-4 py-6">
        <ul className="space-y-1" role="list">
          {shopLinks.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    linkClasses,
                    isActive
                      ? "bg-accent-light text-accent"
                      : "text-text hover:bg-muted-light"
                  )
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <hr className="my-6 border-border" aria-hidden="true" />

        <ul className="space-y-1" role="list">
          {isAuthenticated ? (
            <>
              <li>
                <NavLink to="/account" onClick={onClose} className={cn(linkClasses, "text-text hover:bg-muted-light")}>
                  My Account
                </NavLink>
              </li>
              <li>
                <NavLink to="/orders" onClick={onClose} className={cn(linkClasses, "text-text hover:bg-muted-light")}>
                  My Orders
                </NavLink>
              </li>
              <li>
                <NavLink to="/wishlist" onClick={onClose} className={cn(linkClasses, "text-text hover:bg-muted-light")}>
                  Wishlist
                </NavLink>
              </li>
              <li>
                <NavLink to="/cart" onClick={onClose} className={cn(linkClasses, "text-text hover:bg-muted-light")}>
                  View Cart
                </NavLink>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    onClose();
                  }}
                  className={cn(linkClasses, "w-full text-left text-text hover:bg-muted-light")}
                >
                  Log Out
                </button>
              </li>
            </>
          ) : (
            <>
              <li>
                <NavLink to="/cart" onClick={onClose} className={cn(linkClasses, "text-text hover:bg-muted-light")}>
                  View Cart
                </NavLink>
              </li>
              <li>
                <NavLink to="/login" onClick={onClose} className={cn(linkClasses, "text-text hover:bg-muted-light")}>
                  Log In
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/register"
                  onClick={onClose}
                  className={cn(linkClasses, "text-accent hover:bg-accent-light/50")}
                >
                  Create Account
                </NavLink>
              </li>
            </>
          )}
        </ul>
      </nav>
    </aside>
  );
}
