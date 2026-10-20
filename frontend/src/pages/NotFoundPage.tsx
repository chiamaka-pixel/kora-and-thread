import { siteImages } from "../lib/siteImages";
import { ErrorState } from "../components/ui/ErrorState";
import { usePageTitle } from "../hooks/usePageTitle";

export function NotFoundPage() {
  usePageTitle("Page Not Found");
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <img
          src={siteImages.emptyStates.error404.src}
          alt={siteImages.emptyStates.error404.alt}
          width={siteImages.emptyStates.error404.width}
          height={siteImages.emptyStates.error404.height}
          className="mx-auto mb-8 opacity-60"
          loading="lazy"
        />
        <ErrorState
          title="Page Not Found"
          message="Sorry, we couldn't find the page you're looking for. It might have been moved or doesn't exist."
          onRetry={() => window.location.href = "/"}
          retryLabel="Go Home"
        />
      </div>
    </div>
  );
}