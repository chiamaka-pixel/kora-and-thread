import { type ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

const anchorPropKeys = new Set([
  "href", "hrefLang", "rel", "target", "download", "ping", "referrerPolicy",
  "type", "id", "className", "style", "title", "tabIndex", "role",
  "onClick", "onMouseDown", "onMouseUp", "onMouseEnter", "onMouseLeave",
  "onFocus", "onBlur", "onKeyDown", "onKeyUp",
]);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg" | "xl";
  loading?: boolean;
  fullWidth?: boolean;
  href?: string;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  children,
  href,
  ...props
}: ButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center font-medium transition-all duration-200 ease-out rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50 disabled:cursor-not-allowed";

  const variants = {
    primary:
      "bg-accent text-white hover:bg-accent-hover active:bg-[rgb(157,71,49)] shadow-subtle hover:shadow-soft",
    secondary:
      "bg-text text-bg hover:bg-text/90 active:bg-text shadow-subtle hover:shadow-soft",
    outline:
      "border-2 border-text text-text hover:bg-text hover:text-bg active:bg-text/90",
    ghost:
      "text-text hover:bg-muted-light active:bg-border rounded-lg",
    danger:
      "bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-subtle hover:shadow-soft",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-sm gap-1.5 min-h-[40px]",
    md: "px-5 py-2.5 text-base gap-2 min-h-[44px]",
    lg: "px-7 py-3 text-lg gap-2.5 min-h-[52px]",
    xl: "px-10 py-4 text-xl gap-3 min-h-[60px]",
  };

  const isAnchor = !!href;
  const Comp = isAnchor ? "a" : "button";

  const anchorProps = isAnchor
    ? Object.fromEntries(
        Object.entries({ href, ...props }).filter(([key]) => anchorPropKeys.has(key))
      )
    : { disabled: disabled || loading, ...props };

  return (
    <Comp
      className={cn(
        baseStyles,
        variants[variant],
        sizes[size],
        fullWidth && "w-full",
        className
      )}
      {...anchorProps}
    >
      {loading && !isAnchor && (
        <svg
          className="animate-spin h-4 w-4 sm:h-5 sm:w-5"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {children}
    </Comp>
  );
}

Button.displayName = "Button";