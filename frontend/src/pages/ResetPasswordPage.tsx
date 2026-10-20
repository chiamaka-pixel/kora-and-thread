import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "../api/auth";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { ErrorState } from "../components/ui/ErrorState";
import { backendErrorMessage } from "../lib/httpError";
import { usePageTitle } from "../hooks/usePageTitle";

export function ResetPasswordPage() {
  usePageTitle("Reset Password");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const uid = searchParams.get("uid") || "";
  const token = searchParams.get("token") || "";
  const missingToken = !uid || !token;

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldError(null);

    if (password !== confirmPassword) {
      setFieldError("Passwords do not match");
      return;
    }
    if (password.length < 8) {
      setFieldError("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);
    try {
      await authApi.confirmPasswordReset({ uid, token, password });
      navigate("/login", { replace: true, state: { message: "Password updated. Please sign in." } });
    } catch (err: unknown) {
      setError(
        backendErrorMessage(err, "Failed to reset password. Please try the link again."),
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-md py-12">
        <h1 className="font-serif font-medium text-3xl text-text mb-2">Set a New Password</h1>

        {missingToken ? (
          <div className="mt-6 space-y-4">
            <ErrorState
              title="Invalid reset link"
              message="This link is missing its verification code. Request a new reset email."
              onRetry={() => navigate("/forgot-password")}
              retryLabel="Request New Link"
            />
          </div>
        ) : (
          <>
            <p className="text-muted mb-8">Choose a new password for your account.</p>
            {fieldError && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm" role="alert">
                {fieldError}
              </div>
            )}
            {error && <ErrorState title="Reset failed" message={error} centered={false} />}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="New Password"
                name="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                autoFocus
              />
              <Input
                label="Confirm New Password"
                name="confirm_password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              <Button type="submit" variant="primary" fullWidth size="lg" loading={isLoading}>
                Reset Password
              </Button>
            </form>
          </>
        )}

        <p className="text-center text-muted mt-6">
          <Link to="/login" className="text-accent hover:text-accent-hover font-medium">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
