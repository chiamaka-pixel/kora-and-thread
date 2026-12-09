import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { NewsletterForm } from "./NewsletterForm";

const footerLinks = {
  shop: [
    { label: "All Products", to: "/shop" },
    { label: "New Arrivals", to: "/shop?ordering=-created_at" },
    { label: "Best Sellers", to: "/shop?is_featured=true" },
  ],
  support: [
    { label: "Contact Us", to: "/contact" },
    { label: "Shipping Info", to: "/shipping" },
    { label: "Returns & Exchanges", to: "/returns" },
    { label: "Size Guide", to: "/size-guide" },
    { label: "FAQs", to: "/faq" },
  ],
  company: [{ label: "Our Story", to: "/about" }],
  account: [
    { label: "My Account", to: "/account" },
    { label: "My Orders", to: "/orders" },
    { label: "Wishlist", to: "/wishlist" },
    { label: "Login", to: "/login" },
  ],
};

const socialLinks = [
  { name: "Instagram", href: "https://instagram.com", icon: (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-.128-.058-.537-.072-4.948-.072zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.143a1.202 1.202 0 11-2.404 0 1.202 1.202 0 012.404 0z" />
    </svg>
  ) },
  { name: "Facebook", href: "https://facebook.com", icon: (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path fillRule="evenodd" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" clipRule="evenodd" />
    </svg>
  ) },
  { name: "Twitter", href: "https://twitter.com", icon: (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z" />
    </svg>
  ) },
  { name: "Pinterest", href: "https://pinterest.com", icon: (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 0c-6.627 0-12 5.372-12 12 0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.631-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146 1.124.347 2.317.535 3.554.535 6.627 0 12-5.373 12-12 0-6.628-5.373-12-12-12z" />
    </svg>
  ) },
];

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-text text-white pt-16 lg:pt-20 pb-12">
      <div className="container-main">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12 mb-12 lg:mb-16">
          <div className="lg:col-span-2 space-y-6">
            <Logo size="lg" className="inline-block text-white" />
            <p className="text-white/70 text-base max-w-xs leading-relaxed">
              Curated fashion for the modern wardrobe. Quality craftsmanship, timeless style.
            </p>
            <div className="flex gap-4" role="list" aria-label="Social media links">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white/60 hover:text-white transition-colors duration-200"
                  aria-label={social.name}
                  role="listitem"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="Shop links">
            <h3 className="font-serif font-medium text-lg mb-4">Shop</h3>
            <ul className="space-y-3" role="list">
              {footerLinks.shop.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-white/70 hover:text-white transition-colors duration-200 text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Support links">
            <h3 className="font-serif font-medium text-lg mb-4">Support</h3>
            <ul className="space-y-3" role="list">
              {footerLinks.support.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-white/70 hover:text-white transition-colors duration-200 text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Company links">
            <h3 className="font-serif font-medium text-lg mb-4">Company</h3>
            <ul className="space-y-3" role="list">
              {footerLinks.company.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-white/70 hover:text-white transition-colors duration-200 text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="font-serif font-medium text-lg mb-4">Newsletter</h3>
            <p className="text-white/60 text-sm mb-4 leading-relaxed">
              Subscribe for early access, styling tips, and exclusive offers.
            </p>
            <NewsletterForm
              layout="column"
              tone="dark"
              buttonVariant="outline"
              buttonClassName="border-white/30 text-white hover:bg-white/10"
            />
          </div>
        </div>

        <div className="pt-8 border-t border-white/10">
          <p className="text-white/50 text-xs text-center mb-6 max-w-xl mx-auto leading-relaxed">
            Kora &amp; Thread is a demonstration project. Team members, products and orders are illustrative; payments run in test mode.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-white/50 text-sm">
              &copy; {currentYear} Kora & Thread. All rights reserved.
            </p>
            <div className="flex items-center gap-4 text-sm text-white/50">
              <div className="flex items-center gap-2" aria-label="Accepted payment methods">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M2.5 3h19a.5.5 0 01.5.5v14a.5.5 0 01-.5.5h-19a.5.5 0 01-.5-.5v-14a.5.5 0 01.5-.5zm0 1.5v11h19v-11h-19zm11.5 8.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm4 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M2.5 3h19a.5.5 0 01.5.5v14a.5.5 0 01-.5.5h-19a.5.5 0 01-.5-.5v-14a.5.5 0 01.5-.5zm0 1.5v11h19v-11h-19zm4 4.5h11v1H6.5v-1zm0 3h11v1H6.5v-1z" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3 4h18v16H3V4zm2 2v12h14V6H5zm9 3a2 2 0 110-4 2 2 0 010 4zm-4-2a2 2 0 110-4 2 2 0 010 4z" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}