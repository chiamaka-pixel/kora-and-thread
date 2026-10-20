import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { cn } from "../../lib/utils";
import { Hamburger } from "./Hamburger";
import { Logo } from "./Logo";

const mobileLinks = [
  { to: "/shop", label: "Shop All" },
  { to: "/shop?category=tops", label: "Tops" },
  { to: "/shop?category=dresses", label: "Dresses" },
  { to: "/shop?category=trousers-skirts", label: "Trousers & Skirts" },
  { to: "/shop?category=outerwear", label: "Outerwear" },
  { to: "/shop?category=accessories", label: "Accessories" },
  { to: "/about", label: "Our Story" },
];

export function MobileMenu({
  isOpen,
  onClose,
  onToggle,
}: {
  isOpen: boolean;
  onClose: () => void;
  onToggle: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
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
    }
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
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-fade-in lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={menuRef}
        className="fixed inset-y-0 left-0 z-50 w-full max-w-sm bg-white shadow-strong animate-slide-in-left lg:hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
        tabIndex={-1}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <Logo size="lg" />
            <Hamburger
              ref={hamburgerRef}
              isOpen={isOpen}
              onClick={onToggle}
              ariaControls="mobile-menu-content"
            />
          </div>
          <nav id="mobile-menu-content" className="flex-1 overflow-y-auto py-6 px-4">
            <ul className="space-y-1" role="list">
              {mobileLinks.map((link, index) => (
                <li key={link.to} style={{ transitionDelay: `${index * 50}ms` }} className="animate-fade-in">
                  <NavLink
                    to={link.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        "block px-4 py-3 text-base font-medium rounded-lg transition-colors duration-200",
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
          </nav>
          <div className="p-4 border-t border-border space-y-3">
            <NavLink
              to="/account"
              onClick={onClose}
              className="block px-4 py-3 text-base font-medium text-center text-text hover:bg-muted-light rounded-lg transition-colors"
            >
              My Account
            </NavLink>
            <NavLink
              to="/cart"
              onClick={onClose}
              className="block px-4 py-3 text-base font-medium text-center border-2 border-text text-text hover:bg-text hover:text-bg rounded-lg transition-colors"
            >
              View Cart
            </NavLink>
          </div>
        </div>
      </aside>
    </>
  );
}