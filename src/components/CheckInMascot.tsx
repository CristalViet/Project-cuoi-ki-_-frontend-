import React, { useId } from 'react';

interface MascotProps {
  w?: number;
  mouth?: 'smile' | 'happy' | 'sleep' | 'calm';
  heart?: boolean;
  className?: string;
  leafSway?: number;
}

export const CheckInMascot: React.FC<MascotProps> = ({
  w = 150,
  mouth = 'smile',
  heart = false,
  className = '',
  leafSway = 0,
}) => {
  const rawId = useId().replace(/:/g, '_');
  const gradId = 'grad_mascot_' + rawId;

  const eyes =
    mouth === 'sleep' ? (
      <path
        d="M70 108q8 7 16 0M114 108q8 7 16 0"
        stroke="var(--color-text-primary)"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    ) : mouth === 'happy' ? (
      <path
        d="M70 110q8-10 16 0M114 110q8-10 16 0"
        stroke="var(--color-text-primary)"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    ) : (
      <>
        <circle cx="78" cy="106" r="6" fill="var(--color-text-primary)" />
        <circle cx="122" cy="106" r="6" fill="var(--color-text-primary)" />
      </>
    );

  const m =
    mouth === 'calm' ? (
      <path d="M90 124h20" stroke="var(--color-text-primary)" strokeWidth="4" strokeLinecap="round" />
    ) : mouth === 'happy' ? (
      <path
        d="M90 120q10 12 20 0"
        stroke="var(--color-text-primary)"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    ) : mouth === 'sleep' ? (
      <path
        d="M94 122q6 5 12 0"
        stroke="var(--color-text-primary)"
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
      />
    ) : (
      <path
        d="M88 118q12 13 24 0"
        stroke="var(--color-text-primary)"
        strokeWidth="4.2"
        fill="none"
        strokeLinecap="round"
      />
    );

  const heartEl = heart ? (
    <>
      <path
        d="M100 172C72 152 66 130 84 128c9-1 16 7 16 7s7-8 16-7c18 2 12 24-16 44z"
        fill="var(--color-secondary)"
        stroke="var(--color-primary)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M82 138q4-5 9-3"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity={0.7}
      />
    </>
  ) : null;

  return (
    <svg
      className={className}
      width={w}
      height={w * 0.85}
      viewBox="0 0 200 170"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="40%" cy="30%" r="80%">
          <stop offset="0%" stopColor="var(--color-chart-background)" />
          <stop offset="55%" stopColor="var(--color-highlight)" />
          <stop offset="100%" stopColor="#BFE8D5" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="163" rx="62" ry="6" fill="var(--color-primary)" opacity={0.12} />
      <path
        d="M100 52 C100 40 102 34 106 28"
        stroke="var(--color-primary)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M106 30 C112 6 140 2 156 12 C150 34 126 40 106 30z"
        fill="#73CBB4"
        stroke="var(--color-primary)"
        strokeWidth="4"
        strokeLinejoin="round"
        transform={`rotate(${leafSway} 106 30)`}
      />
      <path
        d="M104 32 C96 12 72 8 56 18 C60 38 84 44 104 32z"
        fill="#9DDEC9"
        stroke="var(--color-primary)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M110 28q16-2 30-6"
        stroke="var(--color-primary)"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
        opacity={0.6}
      />
      <path
        d="M28 142 C14 92 56 52 100 52 C144 52 186 92 172 142 C168 162 140 168 100 168 C60 168 32 162 28 142z"
        fill={`url(#${gradId})`}
        stroke="var(--color-primary)"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <ellipse
        cx="62"
        cy="78"
        rx="16"
        ry="9"
        fill="#fff"
        opacity={0.45}
        transform="rotate(-25 62 78)"
      />
      {eyes}
      <ellipse cx="60" cy="122" rx="12" ry="8" fill="#f6a5a5" opacity={0.75} />
      <ellipse cx="140" cy="122" rx="12" ry="8" fill="#f6a5a5" opacity={0.75} />
      {m}
      {heartEl}
    </svg>
  );
};
