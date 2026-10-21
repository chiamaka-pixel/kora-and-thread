import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Spinner } from "../components/ui/Spinner";
import { backendErrorMessage } from "../lib/httpError";
import { usePageTitle } from "../hooks/usePageTitle";

export function AccountPage() {
  usePageTitle("My Account");
  const { user, updateProfile, refreshUser, isLoading: authLoading } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    first_name: user?.first_name || "",
    last_name: user?.last_name || "",
    phone: user?.phone || "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);

    try {
      await updateProfile(formData);
      await refreshUser();
      setIsEditing(false);
    } catch (err: unknown) {
      const message = backendErrorMessage(err, "Failed to update your profile. Please try again.");
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  if (authLoading) {
    return (
      <div className="container-main py-16 lg:py-24 flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-main py-16 lg:py-24 text-center">
        <h1 className="font-serif font-medium text-3xl text-text mb-4">Please Sign In</h1>
        <p className="text-muted mb-6">You need to be logged in to view your account.</p>
        <Link to="/login">
          <Button variant="primary" size="lg">Sign In</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text">My Account</h1>
            <p className="text-muted mt-1">Manage your profile and preferences.</p>
          </div>
          {!isEditing && (
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              Edit Profile
            </Button>
          )}
        </div>

        <div className="bg-white border border-border rounded-xl overflow-hidden">
          <div className="p-6 border-b border-border">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-accent-light text-accent flex items-center justify-center text-2xl font-medium">
                {formData.first_name.charAt(0).toUpperCase()}{formData.last_name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="font-serif font-medium text-xl text-text">{formData.first_name} {formData.last_name}</h2>
                <p className="text-muted">{user.email}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-6" noValidate>
            <div className="grid sm:grid-cols-2 gap-6">
              <Input
                label="First Name"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                required
                disabled={!isEditing}
              />
              <Input
                label="Last Name"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                required
                disabled={!isEditing}
              />
            </div>
            <Input
              label="Email"
              name="email"
              type="email"
              value={user.email}
              onChange={handleChange}
              disabled
              helperText="Email cannot be changed"
            />
            <Input
              label="Phone Number"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              disabled={!isEditing}
              autoComplete="tel"
            />

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm" role="alert">
                {error}
              </div>
            )}

            {isEditing && (
              <div className="flex gap-4 pt-4 border-t border-border">
                <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={isSaving}>
                  Save Changes
                </Button>
              </div>
            )}
          </form>
        </div>

        <nav className="mt-8 space-y-2" aria-label="Account navigation">
          <Link to="/orders" className="block p-4 bg-white border border-border rounded-xl hover:bg-muted-light transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-muted-light text-text flex items-center justify-center">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-text">My Orders</h3>
                <p className="text-sm text-muted">View your order history and status</p>
              </div>
              <svg className="w-5 h-5 text-muted ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </Link>

          <Link to="/wishlist" className="block p-4 bg-white border border-border rounded-xl hover:bg-muted-light transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-muted-light text-text flex items-center justify-center">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-text">Wishlist</h3>
                <p className="text-sm text-muted">Your saved items</p>
              </div>
              <svg className="w-5 h-5 text-muted ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </Link>
        </nav>
      </div>
    </div>
  );
}