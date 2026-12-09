import { Link } from "react-router-dom";
import { catalogApi } from "../api/catalog";
import { siteImages } from "../lib/siteImages";
import { Button } from "../components/ui/Button";
import { NewsletterForm } from "../components/layout/NewsletterForm";
import { ProductCard } from "../components/product/ProductCard";
import { CategoryCard } from "../components/product/CategoryCard";
import { Skeleton, ProductGridSkeleton } from "../components/ui/Skeleton";
import { useQuery } from "@tanstack/react-query";
import { usePageTitle } from "../hooks/usePageTitle";

export function HomePage() {
  usePageTitle();
  const { data: featuredProducts, isLoading: featuredLoading } = useQuery({
    queryKey: ["featuredProducts"],
    queryFn: () => catalogApi.getFeaturedProducts().then((r) => r.data.results),
  });
  const { data: newArrivals, isLoading: newArrivalsLoading } = useQuery({
    queryKey: ["newArrivals"],
    queryFn: () => catalogApi.getNewArrivals().then((r) => r.data.results),
  });
  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: () => catalogApi.getCategories().then((r) => r.data),
  });

  const isLoading = featuredLoading || newArrivalsLoading || categoriesLoading;

  return (
    <div className="bg-bg">
      <section className="relative overflow-hidden min-h-[440px] lg:min-h-0" aria-labelledby="hero-heading">
        <div className="absolute inset-0 lg:relative lg:aspect-[21/9] lg:max-h-[80vh]">
          <img
            src={siteImages.hero.src}
            alt={siteImages.hero.alt}
            width={siteImages.hero.width}
            height={siteImages.hero.height}
            className="w-full h-full object-cover object-center"
            loading="eager"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/30 lg:from-black/55 lg:via-black/25 lg:to-transparent" />
        </div>
        <div className="relative container-main pt-20 pb-16 sm:pt-28 sm:pb-20 lg:pt-0 lg:pb-0 lg:absolute lg:inset-0 lg:flex lg:items-center">
          <div className="max-w-2xl">
            <h1 id="hero-heading" className="font-serif font-medium text-4xl sm:text-5xl lg:text-6xl text-white mb-6 leading-tight">
              Curated Fashion for the Modern Wardrobe
            </h1>
            <p className="text-white/90 text-lg sm:text-xl mb-8 max-w-md leading-relaxed">
              Discover timeless pieces crafted with exceptional quality. Elevate your style with confidence.
            </p>
            <Button variant="secondary" size="lg" className="w-auto" href="/shop">
              Shop Collection
            </Button>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 container-main" aria-labelledby="categories-heading">
        <div className="text-center max-w-2xl mx-auto mb-12 lg:mb-16">
          <h2 id="categories-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-4">
            Shop by Category
          </h2>
          <p className="text-muted text-base lg:text-lg">
            Explore our carefully curated collections for every occasion.
          </p>
        </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} variant="rectangular" className="aspect-square" />
              ))}
            </div>
          ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6">
            {categories?.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        )}
      </section>

      <section className="py-16 lg:py-24 bg-muted-light" aria-labelledby="featured-heading">
        <div className="container-main">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-12 lg:mb-16">
            <div>
              <h2 id="featured-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-2">
                Featured Collection
              </h2>
              <p className="text-muted">Handpicked favorites from our latest arrivals.</p>
            </div>
            <Link to="/shop?is_featured=true" className="text-accent hover:text-accent-hover font-medium text-sm flex items-center gap-1">
              View All
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredProducts?.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="py-16 lg:py-24 container-main" aria-labelledby="new-arrivals-heading">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-12 lg:mb-16">
          <div>
            <h2 id="new-arrivals-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-2">
              New Arrivals
            </h2>
            <p className="text-muted">Fresh styles just landed.</p>
          </div>
          <Link to="/shop?ordering=-created_at" className="text-accent hover:text-accent-hover font-medium text-sm flex items-center gap-1">
            View All
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

{isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {newArrivals?.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="py-16 lg:py-24 bg-text text-white" aria-labelledby="promo-heading">
        <div className="container-main">
          <div className="relative rounded-2xl overflow-hidden aspect-[3/1] lg:aspect-[4/1] max-h-[400px]">
            <img
              src={siteImages.promo.banner.src}
              alt={siteImages.promo.banner.alt}
              width={siteImages.promo.banner.width}
              height={siteImages.promo.banner.height}
              className="w-full h-full object-cover object-center"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-text/90 via-text/60 to-transparent" />
            <div className="absolute inset-0 flex items-center container-main">
              <div className="max-w-xl">
                <h2 id="promo-heading" className="font-serif font-medium text-3xl lg:text-4xl xl:text-5xl mb-4 leading-tight">
                  Free Delivery Within Lagos
                </h2>
                <p className="text-white/90 text-lg mb-8 max-w-md">
                  On orders over ₦50,000. Shop now and enjoy complimentary shipping.
                </p>
                <Button variant="secondary" size="lg" href="/shop">
                  Shop Now
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 container-main" aria-labelledby="brand-heading">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div>
            <img
              src={siteImages.brand.story.src}
              alt={siteImages.brand.story.alt}
              width={siteImages.brand.story.width}
              height={siteImages.brand.story.height}
              className="w-full h-auto rounded-xl shadow-soft"
              loading="lazy"
            />
          </div>
          <div>
            <h2 id="brand-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-6">
              Our Story
            </h2>
            <div className="space-y-4 text-muted leading-relaxed">
              <p>
                Founded in 2020, Kora & Thread began with a simple vision: to create clothing that
                transcends seasons. We believe in the power of well-made garments to transform
                how you feel.
              </p>
              <p>
                Every piece in our collection is thoughtfully designed and carefully crafted using
                premium fabrics sourced from trusted mills. We work with skilled artisans who share
                our commitment to quality and sustainability.
              </p>
              <Link to="/about" className="inline-flex items-center gap-2 text-accent hover:text-accent-hover font-medium transition-colors">
                Read Our Story
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-muted-light" aria-labelledby="values-heading">
        <div className="container-main">
          <div className="text-center max-w-2xl mx-auto mb-12 lg:mb-16">
            <h2 id="values-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-4">
              Our Values
            </h2>
            <p className="text-muted text-base lg:text-lg">
              The principles that guide everything we create.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {siteImages.brand.values.map((value, index) => (
              <div key={index} className="text-center space-y-4">
                <div className="aspect-square overflow-hidden rounded-xl mx-auto max-w-xs">
                  <img
                    src={value.src}
                    alt={value.alt}
                    width={value.width}
                    height={value.height}
                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-105"
                    loading="lazy"
                  />
                </div>
                <div>
                  <h3 className="font-serif font-medium text-xl text-text mb-2">
                    {index === 0 ? "Quality Craftsmanship" : index === 1 ? "Timeless Design" : "Sustainable Practices"}
                  </h3>
                  <p className="text-muted text-sm">
                    {index === 0
                      ? "Every garment is crafted with meticulous attention to detail."
                      : index === 1
                      ? "Designs that transcend seasons and trends."
                      : "Committed to responsible sourcing and production."}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 container-main" aria-labelledby="newsletter-heading">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 id="newsletter-heading" className="font-serif font-medium text-3xl lg:text-4xl text-text mb-2">
            Join Our Community
          </h2>
          <p className="text-muted text-base lg:text-lg">
            Subscribe for early access to new collections, styling inspiration, and exclusive offers.
          </p>
          <NewsletterForm layout="row" tone="light" buttonVariant="primary" buttonSize="lg" />
        </div>
      </section>
    </div>
  );
}