import { useState, type FormEvent } from "react";
import axios from "axios";
import { Button } from "../ui/Button";
import { engagementApi } from "../../api/engagement";
import { cn } from "../../lib/utils";

type FormStatus = "idle" | "loading" | "success" | "error";

interface NewsletterFormProps {
  layout?: "row" | "column";
  tone?: "light" | "dark";
  buttonVariant?: "primary" | "secondary" | "outline" | "ghost";
  buttonSize?: "sm" | "md" | "lg";
  buttonClassName?: string;
  inputClassName?: string;
}

export function NewsletterForm({
  layout = "row",
  tone = "light",
  buttonVariant = "primary",
  buttonSize = "md",
  buttonClassName,
  inputClassName,
}: NewsletterFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<FormStatus>("idle");
  const [message, setMessage] = useState("");

  const isDark = tone === "dark";
  const isLoading = status === "loading";

  const darkInputClasses =
    "bg-white/10 border border-white/20 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent";
  const lightInputClasses =
    "bg-white border border-border placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent";

  function handleChange(value: string) {
    setEmail(value);
    if (status === "success" || status === "error") {
      setStatus("idle");
      setMessage("");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;
    setStatus("loading");
    setMessage("");
    try {
      const response = await engagementApi.subscribeToNewsletter(email.trim());
      setStatus("success");
      setMessage(response.data.message);
      setEmail("");
    } catch (error) {
      let errorMessage = "Something went wrong. Please try again.";
      if (axios.isAxiosError(error)) {
        const data = error.response?.data as
          | { email?: string[]; message?: string; detail?: string }
          | undefined;
        if (data?.email && data.email.length > 0) {
          errorMessage = data.email[0];
        } else if (data?.message) {
          errorMessage = data.message;
        } else if (data?.detail) {
          errorMessage = data.detail;
        } else if (error.response?.status === 429) {
          errorMessage = "Too many attempts. Please try again later.";
        }
      }
      setStatus("error");
      setMessage(errorMessage);
    }
  }

  const inputField = (
    <input
      type="email"
      required
      value={email}
      onChange={(e) => handleChange(e.target.value)}
      disabled={isLoading}
      placeholder="Enter your email"
      aria-label="Email address"
      className={cn(
        "text-base rounded-md transition-colors duration-200",
        "disabled:opacity-60 disabled:cursor-not-allowed",
        isDark ? darkInputClasses : lightInputClasses,
        layout === "row"
          ? "flex-1 px-5 py-3.5"
          : "w-full px-4 py-3",
        inputClassName
      )}
    />
  );

  const subscribeButton = (
    <Button
      variant={buttonVariant}
      size={buttonSize}
      type="submit"
      loading={isLoading}
      disabled={isLoading}
      fullWidth={layout === "column"}
      className={buttonClassName}
    >
      {isLoading ? "Subscribing..." : "Subscribe"}
    </Button>
  );

  return (
    <div className="w-full">
      {layout === "column" ? (
        <form className="space-y-3" onSubmit={handleSubmit} noValidate>
          {inputField}
          {subscribeButton}
        </form>
      ) : (
        <form
          className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
          onSubmit={handleSubmit}
        >
          {inputField}
          {subscribeButton}
        </form>
      )}
      <p
        role="status"
        aria-live="polite"
        className={cn(
          "text-sm mt-2",
          layout === "row" && "text-center",
          status === "error"
            ? isDark ? "text-red-300" : "text-red-600"
            : isDark ? "text-green-300" : "text-green-700"
        )}
      >
        {message}
      </p>
    </div>
  );
}
