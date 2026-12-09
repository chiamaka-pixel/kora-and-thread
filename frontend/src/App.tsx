import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { ServerWakeBanner } from "./components/ui/ServerWakeBanner";
import { ScrollToTop } from "./components/layout/ScrollToTop";
import { HomePage } from "./pages/HomePage";
import { ShopPage } from "./pages/ShopPage";
import { ProductPage } from "./pages/ProductPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { OrderConfirmationPage } from "./pages/OrderConfirmationPage";
import { LoginPage } from "./pages/LoginPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { RegisterPage } from "./pages/RegisterPage";
import { AccountPage } from "./pages/AccountPage";
import { OrdersPage } from "./pages/OrdersPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { WishlistPage } from "./pages/WishlistPage";
import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { ShippingPage } from "./pages/ShippingPage";
import { ReturnsPage } from "./pages/ReturnsPage";
import { SizeGuidePage } from "./pages/SizeGuidePage";
import { FaqPage } from "./pages/FaqPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ErrorBoundary, RouteErrorBoundary } from "./components/ErrorBoundary";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const next = `${location.pathname}${location.search}`;
    const params = new URLSearchParams({
      next,
      reason: location.pathname === "/checkout" ? "checkout" : "protected",
    });
    return <Navigate to={`/login?${params.toString()}`} replace />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  return !isAuthenticated ? <>{children}</> : <Navigate to="/" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RouteErrorBoundary><HomePage /></RouteErrorBoundary>} />
      <Route path="/shop" element={<RouteErrorBoundary><ShopPage /></RouteErrorBoundary>} />
      <Route path="/shop/:slug" element={<RouteErrorBoundary><ProductPage /></RouteErrorBoundary>} />
      <Route path="/about" element={<RouteErrorBoundary><AboutPage /></RouteErrorBoundary>} />
      <Route path="/contact" element={<RouteErrorBoundary><ContactPage /></RouteErrorBoundary>} />
      <Route path="/shipping" element={<RouteErrorBoundary><ShippingPage /></RouteErrorBoundary>} />
      <Route path="/returns" element={<RouteErrorBoundary><ReturnsPage /></RouteErrorBoundary>} />
      <Route path="/size-guide" element={<RouteErrorBoundary><SizeGuidePage /></RouteErrorBoundary>} />
      <Route path="/faq" element={<RouteErrorBoundary><FaqPage /></RouteErrorBoundary>} />
      <Route path="/cart" element={<RouteErrorBoundary><CartPage /></RouteErrorBoundary>} />
      <Route path="/checkout" element={<RouteErrorBoundary><ProtectedRoute><CheckoutPage /></ProtectedRoute></RouteErrorBoundary>} />
      <Route path="/order/:id" element={<RouteErrorBoundary><ProtectedRoute><OrderConfirmationPage /></ProtectedRoute></RouteErrorBoundary>} />
      <Route path="/login" element={<RouteErrorBoundary><PublicOnlyRoute><LoginPage /></PublicOnlyRoute></RouteErrorBoundary>} />
      <Route path="/forgot-password" element={<RouteErrorBoundary><ForgotPasswordPage /></RouteErrorBoundary>} />
      <Route path="/reset-password" element={<RouteErrorBoundary><ResetPasswordPage /></RouteErrorBoundary>} />
      <Route path="/register" element={<RouteErrorBoundary><PublicOnlyRoute><RegisterPage /></PublicOnlyRoute></RouteErrorBoundary>} />
      <Route path="/account" element={<RouteErrorBoundary><ProtectedRoute><AccountPage /></ProtectedRoute></RouteErrorBoundary>} />
      <Route path="/orders" element={<RouteErrorBoundary><ProtectedRoute><OrdersPage /></ProtectedRoute></RouteErrorBoundary>} />
      <Route path="/orders/:id" element={<RouteErrorBoundary><ProtectedRoute><OrderDetailPage /></ProtectedRoute></RouteErrorBoundary>} />
      <Route path="/wishlist" element={<RouteErrorBoundary><ProtectedRoute><WishlistPage /></ProtectedRoute></RouteErrorBoundary>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function WelcomeToast() {
  const location = useLocation();
  const navigate = useNavigate();
  const welcome = (location.state as { welcome?: string } | null)?.welcome;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!welcome) return;
    setVisible(true);
    const hideTimer = setTimeout(() => setVisible(false), 5000);
    const clearTimer = setTimeout(() => {
      navigate(location.pathname, { replace: true, state: null });
    }, 5200);
    return () => {
      clearTimeout(hideTimer);
      clearTimeout(clearTimer);
    };
  }, [welcome, location.pathname, navigate]);

  if (!welcome || !visible) return null;

  return (
    <div
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-5 py-3 bg-bg border border-border rounded-full shadow-soft text-sm text-text"
      role="status"
      aria-live="polite"
    >
      {welcome}
    </div>
  );
}

function AppLayout() {
  return (
    <ErrorBoundary>
      <div className="flex flex-col min-h-screen bg-bg">
        <Navbar />
        <main id="main-content" className="flex-1">
          <AppRoutes />
        </main>
        <Footer />
        <WelcomeToast />
        <ServerWakeBanner />
        <ScrollToTop />
      </div>
    </ErrorBoundary>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <AppLayout />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;