import { usePageTitle } from "../hooks/usePageTitle";

export function ShippingPage() {
  usePageTitle("Shipping Info");
  return (
    <div className="bg-bg">
      <header className="container-main pt-16 pb-12 lg:pt-20 text-center" aria-labelledby="shipping-heading">
        <h1 id="shipping-heading" className="font-serif font-medium text-4xl lg:text-5xl text-text mb-4">
          Shipping Info
        </h1>
        <p className="text-muted text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
          What you need to know before your order leaves the studio.
        </p>
      </header>

      <section className="container-main pb-16 lg:pb-24" aria-label="Shipping details">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">Free Delivery Within Lagos</h2>
            {/* Matches the message shown on the home page. */}
            {/* TODO: Confirm the ₦50,000 threshold stays in sync with the promo banner. */}
            <p className="text-muted leading-relaxed">
              Enjoy complimentary delivery on all orders over ₦50,000 within Lagos. There's
              nothing to enter at checkout — the discount is applied automatically.
            </p>
          </div>

          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">Delivering Beyond Lagos</h2>
            {/* TODO: Generic placeholder text — replace with actual delivery zones, fees and timelines. */}
            <p className="text-muted leading-relaxed mb-4">
              We currently deliver within Nigeria. Delivery fees and timelines for locations
              outside Lagos vary, and any applicable fee is shown and confirmed before you
              complete your order.
            </p>
            <p className="text-muted leading-relaxed text-sm">
              If something doesn't look right about a delivery charge, please contact us before
              checkout and we'll help you sort it out.
            </p>
          </div>

          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">After You Order</h2>
            {/* TODO: Generic placeholder text — replace with actual dispatch and tracking details. */}
            <p className="text-muted leading-relaxed">
              Once your order is placed you'll receive an order confirmation, and you can follow
              the status of your purchase at any time under <strong>My Orders</strong> in your
              account. We'll be in touch if anything changes about your delivery.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
