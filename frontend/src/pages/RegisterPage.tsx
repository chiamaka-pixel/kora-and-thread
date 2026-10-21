import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { ErrorState } from "../components/ui/ErrorState";
import { siteImages } from "../lib/siteImages";
import { backendErrorMessage } from "../lib/httpError";
import { usePageTitle } from "../hooks/usePageTitle";

interface RegisterLocationState {
  next?: string;
  message?: string;
}

export function RegisterPage() {
  usePageTitle("Create Account");
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { register } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    confirm_password: "",
  });

  const state = (location.state ?? null) as RegisterLocationState | null;
  const redirectTo =
    state?.next || searchParams.get("next") || searchParams.get("redirect") || "/account";
  const notice = state?.message ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (formData.password !== formData.confirm_password) {
      setError("Passwords do not match");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);

    try {
      const result = await register({
        email: formData.email,
        password: formData.password,
        first_name: formData.first_name,
        last_name: formData.last_name,
      });
      if (result.autoLoggedIn) {
        const target = redirectTo === "/account" ? "/" : redirectTo;
        const greetingName = formData.first_name.trim();
        navigate(target, {
          replace: true,
          state: {
            welcome: `Welcome${greetingName ? `, ${greetingName}` : ""}! Your account is ready and you're signed in.`,
          },
        });
      } else {
        navigate("/login", {
          replace: true,
          state: {
            message:
              "Your account has been created — please log in with your new email and password.",
            next: redirectTo !== "/account" ? redirectTo : undefined,
          },
        });
      }
    } catch (err: unknown) {
      setError(backendErrorMessage(err, "Registration failed. Please try again."));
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

          <h1 className="font-serif font-medium text-3xl text-text mb-2">Create Account</h1>
          <p className="text-muted mb-6">Join us and start shopping.</p>

          {notice && (
            <div className="mb-6 p-4 bg-accent-light border border-accent/30 text-text text-sm rounded-lg" role="status">
              {notice}
            </div>
          )}

          {error && (
            <ErrorState
              title="Registration failed"
              message={error}
              centered={false}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="First Name"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                required
                autoComplete="given-name"
              />
              <Input
                label="Last Name"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                required
                autoComplete="family-name"
              />
            </div>
            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
              autoComplete="email"
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              required
              autoComplete="new-password"
              helperText="At least 8 characters"
            />
            <Input
              label="Confirm Password"
              name="confirm_password"
              type="password"
              value={formData.confirm_password}
              onChange={handleChange}
              required
              autoComplete="new-password"
            />

            <Button type="submit" variant="primary" fullWidth size="lg" loading={isLoading}>
              Create Account
            </Button>
          </form>

          <p className="text-center text-muted mt-6">
            Already have an account?{" "}
            <Link
              to={`/login${redirectTo !== "/account" ? `?next=${encodeURIComponent(redirectTo)}` : ""}`}
              state={notice ? { next: redirectTo, message: notice } : undefined}
              className="text-accent hover:text-accent-hover font-medium"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}