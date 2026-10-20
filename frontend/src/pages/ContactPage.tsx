import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";

const SUPPORT_EMAIL = "Chiamakaehise@gmail.com";
const LOCATION_CITY = "Lagos, Nigeria";

export function ContactPage() {
  usePageTitle("Contact Us");
  return (
    <div className="bg-bg">
      <header className="container-main pt-16 pb-12 lg:pt-20 text-center" aria-labelledby="contact-heading">
        <h1 id="contact-heading" className="font-serif font-medium text-4xl lg:text-5xl text-text mb-4">
          Contact Us
        </h1>
        <p className="text-muted text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
          Questions about an order, sizing, or anything else? We'd love to hear from you.
        </p>
      </header>

      <section className="container-main pb-16 lg:pb-24" aria-label="Contact details">
        <div className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="bg-muted-light rounded-xl p-8 text-center">
            <h2 className="font-serif font-medium text-xl text-text mb-2">Email Us</h2>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-accent hover:text-accent-hover font-medium break-all"
            >
              {SUPPORT_EMAIL}
            </a>
            <p className="text-muted text-sm mt-2 leading-relaxed">
              Include your order number where possible and we'll reply as soon as we can.
            </p>
          </div>

          <div className="bg-muted-light rounded-xl p-8 text-center">
            <h2 className="font-serif font-medium text-xl text-text mb-2">Where We Are</h2>
            <p className="text-text font-medium">{LOCATION_CITY}</p>
            <p className="text-muted text-sm mt-2 leading-relaxed">
              An online boutique with roots in Lagos. We currently ship within Nigeria.
            </p>
          </div>
        </div>

        <div className="max-w-3xl mx-auto mt-10 bg-muted-light rounded-xl p-8">
          <h2 className="font-serif font-medium text-xl text-text mb-2">Before You Write</h2>
          <p className="text-muted leading-relaxed mb-4">
            Many questions are answered right away on these pages:
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/shipping" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              Shipping Info
            </Link>
            <Link to="/returns" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              Returns &amp; Exchanges
            </Link>
            <Link to="/size-guide" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              Size Guide
            </Link>
            <Link to="/faq" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              FAQs
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
