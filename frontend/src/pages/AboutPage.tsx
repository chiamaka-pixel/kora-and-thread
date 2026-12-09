import { siteImages } from "../lib/siteImages";
import { NewsletterForm } from "../components/layout/NewsletterForm";
import { usePageTitle } from "../hooks/usePageTitle";

const team = [
  {
    src: "/images/team/founder.jpg",
    alt: "Founder and Creative Director of Kora & Thread in the design studio",
    name: "Adebola Kora",
    role: "Founder & Creative Director",
    bio: "Leads the creative direction of Kora & Thread and shapes each season's collection.",
  },
  {
    src: "/images/team/cofounder.jpg",
    alt: "Co-Founder and Operations of Kora & Thread beside the boutique rail",
    name: "Chidinma Okafor",
    role: "Co-Founder & Operations",
    bio: "Oversees operations, sourcing and delivery so every order reaches you well.",
  },
  {
    src: "/images/team/head-of-design.jpg",
    alt: "Head of Design of Kora & Thread in the atelier with fabric swatches",
    name: "Amara Okonkwo",
    role: "Head of Design",
    bio: "Develops the silhouettes and fabrics behind our everyday premium wardrobe.",
  },
] as const;

export function AboutPage() {
  usePageTitle("Our Story");
  return (
    <div className="bg-bg">
      <section className="relative overflow-hidden" aria-labelledby="about-hero-heading">
        <div className="aspect-[16/9] lg:aspect-[21/9] max-h-[60vh]">
          <img
            src={siteImages.brand.story.src}
            alt={siteImages.brand.story.alt}
            width={siteImages.brand.story.width}
            height={siteImages.brand.story.height}
            className="w-full h-full object-cover object-center"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/30" />
        </div>
        <div className="absolute inset-0 flex items-center container-main">
          <div className="max-w-2xl">
            <h1 id="about-hero-heading" className="font-serif font-medium text-4xl sm:text-5xl lg:text-6xl text-white mb-6 leading-tight">
              Our Story
            </h1>
            <p className="text-white/90 text-lg sm:text-xl mb-8 max-w-md leading-relaxed">
              Crafting timeless fashion with integrity and passion since 2020.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 container-main" aria-labelledby="mission-heading">
        <div className="max-w-3xl mx-auto text-center mb-16">
          <h2 id="mission-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-4">
            Our Mission
          </h2>
          <p className="text-muted text-base lg:text-lg leading-relaxed">
            We believe that style shouldn't come at the cost of quality or conscience.
            Every piece in our collection is thoughtfully designed and carefully crafted
            using premium fabrics sourced from trusted mills. We work with skilled artisans
            who share our commitment to quality, sustainability, and timeless design.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <article className="text-center space-y-4 p-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-accent-light text-accent flex items-center justify-center">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <h3 className="font-serif font-medium text-xl text-text">Quality Craftsmanship</h3>
            <p className="text-muted leading-relaxed">
              Every garment is crafted with meticulous attention to detail, using premium
              materials that stand the test of time.
            </p>
          </article>

          <article className="text-center space-y-4 p-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-accent-light text-accent flex items-center justify-center">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
              </svg>
            </div>
            <h3 className="font-serif font-medium text-xl text-text">Timeless Design</h3>
            <p className="text-muted leading-relaxed">
              Designs that transcend seasons and trends. We create pieces you'll reach for
              year after year, not just for a single season.
            </p>
          </article>

          <article className="text-center space-y-4 p-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-accent-light text-accent flex items-center justify-center">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2H10a2.5 2.5 0 002.5-2.5V3.935M8.434 7.81a2.42 2.42 0 01-1.42-1.42 2.42 2.42 0 012.42-2.42 2.42 2.42 0 012.42 2.42 2.42 2.42 0 01-2.42 2.42zm11.32 5.82a2.42 2.42 0 013.567 0 2.42 2.42 0 010 3.568 2.42 2.42 0 01-3.567 0 2.42 2.42 0 010-3.568z" />
              </svg>
            </div>
            <h3 className="font-serif font-medium text-xl text-text">Sustainable Practices</h3>
            <p className="text-muted leading-relaxed">
              Committed to responsible sourcing and production. We partner with suppliers
              who share our values for a more sustainable future.
            </p>
          </article>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-muted-light" aria-labelledby="journey-heading">
        <div className="container-main">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <img
                src={siteImages.brand.values[0].src}
                alt={siteImages.brand.values[0].alt}
                width={siteImages.brand.values[0].width}
                height={siteImages.brand.values[0].height}
                className="w-full h-auto rounded-xl shadow-soft"
                loading="lazy"
              />
            </div>
            <div>
              <h2 id="journey-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-6">
                Our Journey
              </h2>
              <div className="space-y-4 text-muted leading-relaxed">
                <p>
                  Kora & Thread was born from a simple idea: create clothing that people
                  genuinely love to wear. Founded in 2020, we started as a small team of
                  designers and makers who believed that fashion could be both beautiful
                  and responsible.
                </p>
                <p>
                  Today, we work with a network of skilled artisans and trusted suppliers
                  to bring our designs to life. Each collection reflects our dedication
                  to quality, sustainability, and timeless style.
                </p>
                <p>
                  We're grateful for every customer who chooses Kora & Thread. Your support
                  allows us to continue creating fashion that makes a difference.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 container-main" aria-labelledby="team-heading">
        <div className="text-center max-w-2xl mx-auto mb-12 lg:mb-16">
          <h2 id="team-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-4">
            Meet the Team
          </h2>
          <p className="text-muted text-base lg:text-lg">
            The passionate people behind Kora & Thread.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {team.map((member) => (
            <article key={member.name} className="text-center space-y-4">
              <div className="aspect-square overflow-hidden rounded-full mx-auto max-w-xs">
                <img
                  src={member.src}
                  alt={member.alt}
                  width={480}
                  height={480}
                  className="w-full h-full object-cover object-center"
                  loading="lazy"
                />
              </div>
              <div>
                <h3 className="font-serif font-medium text-xl text-text mb-1">
                  {member.name}
                </h3>
                <p className="text-accent text-sm font-medium mb-2">
                  {member.role}
                </p>
                <p className="text-muted text-sm">
                  {member.bio}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-text text-white text-center">
        <div className="container-main">
          <h2 className="font-serif font-medium text-3xl lg:text-4xl mb-6">Join Our Journey</h2>
          <p className="text-white/80 text-lg mb-8 max-w-2xl mx-auto">
            Be the first to know about new collections, exclusive offers, and behind-the-scenes stories.
          </p>
          <NewsletterForm layout="row" tone="dark" buttonVariant="secondary" buttonSize="lg" />
        </div>
      </section>

      <div className="py-4 container-main text-center">
        <p className="text-xs text-muted leading-relaxed">
          Kora &amp; Thread is a demonstration project. Team members, products and orders are illustrative; payments run in test mode.
        </p>
      </div>
    </div>
  );
}