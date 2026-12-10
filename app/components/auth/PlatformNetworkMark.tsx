import React from "react";

/** Shield hub with connected nodes — platform connectivity, not vehicle imagery. */
export function PlatformNetworkMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 3.5 18.5 6.5V12c0 4.2-2.8 7.4-6.5 8.5C8.3 19.4 5.5 16.2 5.5 12V6.5L12 3.5Z"
        className="fill-current opacity-90"
      />
      <circle cx="12" cy="11" r="1.6" className="fill-gold" />
      <circle cx="7.5" cy="8.5" r="1.1" className="fill-white/90" />
      <circle cx="16.5" cy="8.5" r="1.1" className="fill-white/90" />
      <circle cx="8.5" cy="14.5" r="1.1" className="fill-white/90" />
      <circle cx="15.5" cy="14.5" r="1.1" className="fill-white/90" />
      <path
        d="M12 11 7.5 8.5M12 11 16.5 8.5M12 11 8.5 14.5M12 11 15.5 14.5"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="0.75"
      />
    </svg>
  );
}