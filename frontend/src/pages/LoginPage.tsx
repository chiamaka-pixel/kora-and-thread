import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { ErrorState } from "../components/ui/ErrorState";
import { siteImages } from "../lib/siteImages";
import { backendErrorMessage } from "../lib/httpError";
import { usePageTitle } from "../hooks/usePageTitle";

interface LoginLocationState {
  next?: string;
  message?: string;
}

const REASON_MESSAGES: Record<string, string> = {
  session: "Your session has expired. Please sign in again to continue.",
  checkout: "Please log in or create an account to place your order.",
  protected: "Please log in to view this page.",
};

export function LoginPage() {
  usePageTitle("Sign In");
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({ email: "", password: "" });

  const state = (location.state ?? null) as LoginLocationState | null;
  const reason = searchParams.get("reason");
  const redirectTo =
    state?.next || searchParams.get("next") || searchParams.get("redirect") || "/account";
  const notice = state?.message ?? (reason && REASON_MESSAGES[reason]) ?? null;
  const canGoBackAfterAuth = redirectTo !== "/account";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await login(formData.email, formData.password);
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setError(backendErrorMessage(err, "Login failed. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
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
          <p className="font-serif font-medium text-3xl lg:text-4xl mb-2">Kora & Thread</p>
          <p className="text-white/80 max-w-md">Curated fashion for the modern wardrobe. Quality craftsmanship, timeless style.</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 text-center">
            <Link to="/" className="font-serif font-medium text-3xl text-text">
              Kora & Thread
            </Link>
          </div>

          <h1 className="font-serif font-medium text-3xl text-text mb-2">Welcome Back</h1>
          <p className="text-muted mb-6">Sign in to your account to continue shopping.</p>

          {notice && (
            <div className="mb-6 p-4 bg-accent-light border border-accent/30 text-text text-sm rounded-lg" role="status">
              {notice}
            </div>
          )}

          {error && (
            <ErrorState
              title="Sign in failed"
              message={error}
              centered={false}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
              autoComplete="email"
              error={error?.includes("email") ? error : undefined}
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              required
              autoComplete="current-password"
              error={error?.includes("password") ? error : undefined}
            />

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 text-accent border-border rounded focus:ring-accent" />
                <span className="text-sm text-text">Remember me</span>
              </label>
              <Link to="/forgot-password" className="text-sm text-accent hover:text-accent-hover font-medium">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" variant="primary" fullWidth size="lg" loading={isLoading}>
              Sign In
            </Button>
          </form>

          <p className="text-center text-muted mt-6">
            Don't have an account?{" "}
            <Link
              to="/register"
              state={canGoBackAfterAuth || notice ? { next: redirectTo, message: notice ?? undefined } : undefined}
              className="text-accent hover:text-accent-hover font-medium"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}