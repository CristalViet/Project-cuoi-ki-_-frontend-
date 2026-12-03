import React from 'react';

/**
 * Decorative pastel blossoms + leaves cluster for the SharingFlowScreen desktop header
 */
export const HeaderFlowerCluster: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 88 76"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    {/* Soft ground leaves */}
    <path d="M44 68C32 54 16 48 8 54C16 66 30 70 44 68Z" fill="#B8D99B" />
    <path d="M46 68C58 54 74 48 82 54C74 66 60 70 46 68Z" fill="#A5CD89" />
    <path d="M45 68C38 50 38 38 45 28C52 38 52 50 45 68Z" fill="#CCE5B3" />

    {/* Stems */}
    <path d="M31 66C29 52 27 42 26 32" stroke="#7AA86B" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M52 66C55 50 58 38 60 25" stroke="#7AA86B" strokeWidth="2.4" strokeLinecap="round" />

    {/* Left flower */}
    <g transform="translate(25, 29)">
      <circle cx="0" cy="-9" r="6.5" fill="#FFF3C8" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="8.5" cy="-2.8" r="6.5" fill="#FFF3C8" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="5.2" cy="7.2" r="6.5" fill="#FFF3C8" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="-5.2" cy="7.2" r="6.5" fill="#FFF3C8" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="-8.5" cy="-2.8" r="6.5" fill="#FFF3C8" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="0" cy="0" r="5" fill="#F6B856" />
    </g>

    {/* Right taller flower */}
    <g transform="translate(60, 22)">
      <circle cx="0" cy="-10" r="7" fill="#FFF5D4" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="9.5" cy="-3" r="7" fill="#FFF5D4" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="5.8" cy="8" r="7" fill="#FFF5D4" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="-5.8" cy="8" r="7" fill="#FFF5D4" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="-9.5" cy="-3" r="7" fill="#FFF5D4" stroke="#EBC374" strokeWidth="1.2" />
      <circle cx="0" cy="0" r="5.5" fill="#F5AE46" />
    </g>
  </svg>
);

/** Desktop mailbox artwork; the mobile layout keeps its portrait animation. */
export const DesktopMailboxBackdrop: React.FC = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
    <img
      src="/assets/mochi-mailbox-desktop.gif"
      alt=""
      width={1920}
      height={1080}
      className="h-full w-full object-cover object-center"
      draggable={false}
    />
  </div>
);
