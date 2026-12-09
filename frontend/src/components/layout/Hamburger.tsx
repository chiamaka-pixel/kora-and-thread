import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

interface HamburgerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isOpen: boolean;
  ariaControls: string;
}

export const Hamburger = forwardRef<HTMLButtonElement, HamburgerProps>(
  ({ className, isOpen, ariaControls, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "relative inline-flex flex-col items-center justify-center gap-[6px] p-2",
          "rounded-md bg-transparent border-0",
          "hover:bg-muted-light active:bg-border",
          "transition-colors duration-200 ease-out",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "min-h-[44px] min-w-[44px]",
          "overflow-visible",
          className
        )}
        aria-expanded={isOpen}
        aria-controls={ariaControls}
aria-label={isOpen ? "Close menu" : "Open menu"}
      {...props}
    >
        <span
          className={cn(
            "block w-6 h-0.5 flex-none bg-text rounded",
            "transition-all duration-200 ease-out",
            "origin-center",
            isOpen && "rotate-45 translate-y-[4px]",
            !isOpen && "rotate-0 translate-y-0"
          )}
          aria-hidden="true"
        />
        <span
          className={cn(
            "block w-6 h-0.5 flex-none bg-text rounded",
            "transition-opacity duration-200 ease-out",
            isOpen && "opacity-0",
            !isOpen && "opacity-100"
          )}
          aria-hidden="true"
        />
        <span
          className={cn(
            "block w-6 h-0.5 flex-none bg-text rounded",
            "transition-all duration-200 ease-out",
            "origin-center",
            isOpen && "-rotate-45 -translate-y-[4px]",
            !isOpen && "rotate-0 translate-y-0"
          )}
          aria-hidden="true"
        />
      </button>
    );
  }
);

Hamburger.displayName = "Hamburger";