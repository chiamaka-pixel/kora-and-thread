import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";

const SUPPORT_EMAIL = "Chiamakaehise@gmail.com";

const faqs = [
  {
    question: "Do you offer free delivery?",
    // TODO: Confirm threshold matches the promo banner.
    answer:
      "Yes — delivery is free within Lagos on orders over ₦50,000. For locations outside Lagos, any delivery fee is shown and confirmed before you complete your order.",
  },
  {
    question: "How long does delivery take?",
    // TODO: Replace with real timelines once known.
    answer:
      "Timelines vary by location and are confirmed at checkout. You can follow your order's status at any time under My Orders in your account.",
  },
  {
    question: "Can I return an item?",
    answer:
      "Yes — you have 7 days from delivery to start a return, as long as the item is unworn, unused, and the tags are still attached. See our returns page for the details.",
  },
  {
    question: "How do I pay?",
    // TODO: Confirm payment behavior while the store runs in demo mode.
    answer:
      "Payments are currently processed in test mode and are not charged. When real payments go live, we'll update this page with the accepted payment methods.",
  },
  {
    question: "What size should I order?",
    answer:
      "Check our size guide — it lists measurements in centimetres for every size from XS to XL. If you fall between sizes, we recommend taking the larger one.",
  },
  {
    question: "How do I track my order?",
    answer:
      "Log in and open My Orders to see the status of every purchase you've made, from confirmation through delivery.",
  },
  {
    question: "How do I get in touch?",
    answer: `Email us at ${SUPPORT_EMAIL} and we'll get back to you as soon as we can.`,
  },
] as const;

export function FaqPage() {
  usePageTitle("FAQs");
  return (
    <div className="bg-bg">
      <header className="container-main pt-16 pb-12 lg:pt-20 text-center" aria-labelledby="faq-heading">
        <h1 id="faq-heading" className="font-serif font-medium text-4xl lg:text-5xl text-text mb-4">
          FAQs
        </h1>
        <p className="text-muted text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
          The short answers to the questions we hear most.
        </p>
      </header>

      <section className="container-main pb-16 lg:pb-24" aria-label="Frequently asked questions">
        <div className="max-w-3xl mx-auto space-y-4">
          {faqs.map((faq) => (
            <div key={faq.question} className="bg-muted-light rounded-xl p-6 sm:p-8">
              <h2 className="font-serif font-medium text-xl text-text mb-2">{faq.question}</h2>
              <p className="text-muted leading-relaxed">{faq.answer}</p>
            </div>
          ))}
          <p className="text-muted text-sm max-w-2xl mx-auto mt-8">
            Didn't find your answer? Our{" "}
            <Link to="/shipping" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              shipping
            </Link>
            ,{" "}
            <Link to="/returns" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              returns
            </Link>
            , and{" "}
            <Link to="/size-guide" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              size guide
            </Link>{" "}
            pages have more detail, or{" "}
            <Link to="/contact" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">
              contact us
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
