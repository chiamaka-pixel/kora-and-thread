import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";

const SUPPORT_EMAIL = "Chiamakaehise@gmail.com";

export function ReturnsPage() {
  usePageTitle("Returns & Exchanges");
  return (
    <div className="bg-bg">
      <header className="container-main pt-16 pb-12 lg:pt-20 text-center" aria-labelledby="returns-heading">
        <h1 id="returns-heading" className="font-serif font-medium text-4xl lg:text-5xl text-text mb-4">
          Returns &amp; Exchanges
        </h1>
        <p className="text-muted text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
          Simple and fair — our returns policy in plain language.
        </p>
      </header>

      <section className="container-main pb-16 lg:pb-24" aria-label="Returns policy">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">The Short Version</h2>
            {/* TODO: Confirm the 7-day window. */}
            <ul className="text-muted leading-relaxed space-y-2" role="list">
              <li>You have <strong>7 days</strong> from delivery to start a return.</li>
              <li>Items must be <strong>unworn and unused</strong>, with <strong>tags attached</strong>.</li>
              <li>Approved returns are refunded to your original payment method.</li>
            </ul>
          </div>

          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">How to Start a Return</h2>
            <ol className="text-muted leading-relaxed space-y-2" role="list">
              <li>Email us at <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:text-accent-hover font-medium break-all">{SUPPORT_EMAIL}</a> with your order number and the items you'd like to return.</li>
              <li>Keep everything as it arrived — unworn, unused, tags attached, and in the original packaging where possible.</li>
              {/* TODO: Confirm who covers return shipping and how refunds are processed. */}
              <li>Once your return is received and checked, we'll confirm the outcome by email and process your refund.</li>
            </ol>
          </div>

          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">Not Sure It Fits?</h2>
            <p className="text-muted leading-relaxed mb-4">
              Check our <Link to="/size-guide" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">size guide</Link> before
              ordering — it's the easiest way to avoid a return. Questions about a specific
              piece? <Link to="/contact" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">Contact us</Link> and
              we'll help.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
