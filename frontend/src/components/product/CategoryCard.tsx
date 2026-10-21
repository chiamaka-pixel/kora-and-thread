import { useState } from "react";
import { Link } from "react-router-dom";
import type { Category } from "../../types/api";

interface CategoryCardProps {
  category: Category;
}

export function CategoryCard({ category }: CategoryCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = category.image;
  const showFallback = !imageUrl || imageFailed;

  return (
    <Link
      to={`/shop?category=${category.slug}`}
      className="group relative aspect-square overflow-hidden rounded-xl block"
      aria-label={`Shop ${category.name}`}
    >
      {showFallback ? (
        <div className="w-full h-full bg-muted-light flex flex-col items-center justify-center text-center p-6">
          <h3 className="font-serif font-medium text-xl lg:text-2xl text-text">{category.name}</h3>
          <span className="text-muted text-xs uppercase tracking-wide mt-2">Coming soon</span>
        </div>
      ) : (
        <>
          <img
            src={imageUrl}
            alt={`${category.name} collection`}
            width={600}
            height={600}
            className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
            <h3 className="font-serif font-medium text-2xl lg:text-3xl mb-1">{category.name}</h3>
            <span className="text-white text-base font-semibold inline-flex items-center gap-1.5 min-h-[44px]">
              Shop Now
              <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </div>
        </>
      )}
    </Link>
  );
}
