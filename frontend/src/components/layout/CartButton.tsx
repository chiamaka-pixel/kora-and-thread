import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { useCart } from "../../context/CartContext";

export function CartButton() {
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  const [prevCount, setPrevCount] = useState(0);
  const [showBump, setShowBump] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (itemCount !== prevCount && prevCount !== 0) {
      setShowBump(true);
      setTimeout(() => setShowBump(false), 300);
    }
    setPrevCount(itemCount);
  }, [itemCount, mounted, prevCount]);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate("/cart");
  };

  if (!mounted) {
    return (
      <Link to="/cart" className="relative" aria-label="Cart (0 items)">
        <Button variant="ghost" size="lg" className="relative p-2">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a2 2 0 00-2-2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2v-5" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 3v4M6 3h12" />
          </svg>
        </Button>
      </Link>
    );
  }

  return (
    <Link to="/cart" onClick={handleClick} className="relative" aria-label={`Cart (${itemCount} items)`}>
      <Button variant="ghost" size="lg" className="relative p-2">
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a2 2 0 00-2-2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2v-5" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 3v4M6 3h12" />
        </svg>
      </Button>
      {itemCount > 0 && (
        <span
          className={cn(
            "absolute -top-1 -right-1 flex items-center justify-center",
            "min-w-[18px] h-[18px] px-1.5",
            "bg-accent text-white text-[10px] font-bold rounded-full",
            "border-2 border-bg",
            "animate-bump",
            showBump && "animate-bump"
          )}
          aria-live="polite"
          aria-atomic="true"
        >
          {itemCount > 99 ? "99+" : itemCount}
        </span>
      )}
    </Link>
  );
}