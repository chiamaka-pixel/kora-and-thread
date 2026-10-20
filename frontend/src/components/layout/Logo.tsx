import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function Logo({ className, size = "md" }: LogoProps) {
  const sizes = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-3xl",
  };

  return (
    <Link
      to="/"
      className={cn(
        "font-serif font-medium text-text hover:text-accent",
        "transition-colors duration-200 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg rounded-md",
        sizes[size],
        className
      )}
      aria-label="Kora & Thread - Home"
    >
      Kora & Thread
    </Link>
  );
}