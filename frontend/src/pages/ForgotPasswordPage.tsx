import { useState } from "react";
import { Link } from "react-router-dom";
import { authApi } from "../api/auth";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { ErrorState } from "../components/ui/ErrorState";
import { siteImages } from "../lib/siteImages";
import { backendErrorMessage } from "../lib/httpError";
import { usePageTitle } from "../hooks/usePageTitle";

export function ForgotPasswordPage() {
  usePageTitle("Forgot Password");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await authApi.requestPasswordReset(email);
      setSubmitted(true);
    } catch (err: unknown) {
      setError(backendErrorMessage(err, "Something went wrong. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex">
      <div className="hidden lg:flex lg:w-1/2 relative">
        <img
          src={siteImages.auth.sideImage.src}
          alt={siteImages.auth.sideImage.alt}
          width={siteImages.auth.sideImage.width}
          height={siteImages.auth.sideImage.height}
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-text/80 via-text/20 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 text-white">
          <p className="font-serif font-medium text-3xl lg:text-4xl mb-2">Kora &amp; Thread</p>
          <p className="text-white/80 max-w-md">Curated fashion for the modern wardrobe.</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 text-center">
            <Link to="/" className="font-serif font-medium text-3xl text-text">
              Kora &amp; Thread
            </Link>
          </div>

          <h1 className="font-serif font-medium text-3xl text-text mb-2">Forgot Password</h1>
          <p className="text-muted mb-8">
            Enter the email linked to your account and we&apos;ll send you a reset link.
          </p>

          {submitted ? (
            <div className="p-4 bg-green-50 border border-green-200 text-green-800 rounded-lg text-sm" role="status">
              If an account exists with that email, a reset link is on its way. Check your inbox
              (and spam folder).
            </div>
          ) : (
            <>
              {error && (
                <ErrorState title="Request failed" message={error} centered={false} />
              )}
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  label="Email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus
                />
                <Button type="submit" variant="primary" fullWidth size="lg" loading={isLoading}>
                  Send Reset Link
                </Button>
              </form>
            </>
          )}

          <p className="text-center text-muted mt-6">
            Remembered it?{" "}
            <Link to="/login" className="text-accent hover:text-accent-hover font-medium">
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
