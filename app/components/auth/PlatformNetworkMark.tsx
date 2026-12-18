import React from "react";

/** Shield hub with connected nodes — protection + multi-insurer platform. */
export function PlatformNetworkMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.75 19 6v5.75c0 4.55-3.05 8.05-7 9.25-3.95-1.2-7-4.7-7-9.25V6L12 2.75Z"
        className="fill-current"
        opacity="0.92"
      />
      <path
        d="M12 11.2 7.2 8.4M12 11.2 16.8 8.4M12 11.2 8.2 15.1M12 11.2 15.8 15.1"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="11.2" r="2.05" className="fill-gold" />
      <circle cx="7.2" cy="8.4" r="1.25" fill="white" fillOpacity="0.95" />
      <circle cx="16.8" cy="8.4" r="1.25" fill="white" fillOpacity="0.95" />
      <circle cx="8.2" cy="15.1" r="1.25" fill="white" fillOpacity="0.95" />
      <circle cx="15.8" cy="15.1" r="1.25" fill="white" fillOpacity="0.95" />
    </svg>
  );
}