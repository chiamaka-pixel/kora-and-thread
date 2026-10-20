import { type HTMLAttributes } from "react";
import { cn } from "../../lib/utils";
import { Button } from "./Button";
import { Spinner } from "./Spinner";

export interface ErrorStateProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  centered?: boolean;
}

export function ErrorState({
  title = "Something went wrong",
  message = "We encountered an error. Please try again.",
  onRetry,
  retryLabel = "Try Again",
  centered = true,
  className,
  children,
  ...props
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "py-16 lg:py-24",
        centered && "flex flex-col items-center text-center px-4",
        className
      )}
      {...props}
    >
      <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-100 flex items-center justify-center">
        <svg
          className="w-10 h-10 text-red-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      </div>
      <h2 className="text-2xl lg:text-3xl font-serif font-medium text-text mb-3">
        {title}
      </h2>
      <p className="text-muted lg:text-base max-w-md mx-auto mb-8">
        {message}
      </p>
      {onRetry && (
        <Button variant="primary" onClick={onRetry} disabled={false}>
          <Spinner size="sm" color="white" className="mr-2" />
          {retryLabel}
        </Button>
      )}
      {children}
    </div>
  );
}

export function NetworkErrorState(onRetry: () => void) {
  return (
    <ErrorState
      title="Connection lost"
      message="Unable to reach the server. Please check your internet connection and try again."
      onRetry={onRetry}
      retryLabel="Reconnect"
    />
  );
}

export function NotFoundErrorState(onGoHome: () => void) {
  return (
    <ErrorState
      title="Page not found"
      message="The page you're looking for doesn't exist or has been moved."
      onRetry={onGoHome}
      retryLabel="Go Home"
    />
  );
}

export function ServerErrorState(onRetry: () => void) {
  return (
    <ErrorState
      title="Server error"
      message="Something went wrong on our end. We're working on it. Please try again in a moment."
      onRetry={onRetry}
    />
  );
}