import React from 'react';

/** White outline avatar/person icon — matches login.png */
export function AvatarIcon({ size = 56 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer circle */}
      <circle cx="28" cy="28" r="26" stroke="white" strokeWidth="2" />
      {/* Head */}
      <circle cx="28" cy="21" r="8" stroke="white" strokeWidth="2" />
      {/* Body / shoulders arc */}
      <path
        d="M10 46c0-9.941 8.059-18 18-18s18 8.059 18 18"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** White outline envelope icon — matches login.png */
export function EnvelopeIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="2" y="4" width="20" height="16" rx="2" stroke="white" strokeWidth="1.8" />
      <path d="M2 7l10 7 10-7" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** White outline padlock icon — matches login.png */
export function PadlockIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Shackle */}
      <path
        d="M8 11V7a4 4 0 0 1 8 0v4"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Body */}
      <rect x="4" y="11" width="16" height="11" rx="2" stroke="white" strokeWidth="1.8" />
      {/* Keyhole dot */}
      <circle cx="12" cy="16" r="1.5" fill="white" />
    </svg>
  );
}
