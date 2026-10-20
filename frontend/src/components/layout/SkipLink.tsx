export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 px-4 py-2 bg-accent text-white rounded-md font-medium transition-colors"
    >
      Skip to main content
    </a>
  );
}