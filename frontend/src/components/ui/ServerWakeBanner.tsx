import { useEffect, useState } from "react";
import { subscribeToWake } from "../../api/client";

export function ServerWakeBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => subscribeToWake(setVisible), []);

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-4 py-2.5 bg-bg border border-border rounded-full shadow-soft text-xs sm:text-sm text-muted flex items-center gap-2.5"
      role="status"
    >
      <span
        className="animate-spin h-4 w-4 flex-shrink-0 border-2 border-accent border-t-transparent rounded-full"
        aria-hidden="true"
      ></span>
      Waking up the server — this can take up to a minute on the first visit.
    </div>
  );
}
