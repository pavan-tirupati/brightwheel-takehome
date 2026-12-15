// Cubby's mark: a simple bear cub face in brightwheel-style indigo. Original drawing, not a brand asset.
export function CubbyMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5.2" cy="5.6" r="3.6" fill="#5762cf" />
      <circle cx="18.8" cy="5.6" r="3.6" fill="#5762cf" />
      <circle cx="5.2" cy="5.6" r="1.8" fill="#cfd4f5" />
      <circle cx="18.8" cy="5.6" r="1.8" fill="#cfd4f5" />
      <circle cx="12" cy="13" r="9.5" fill="#5762cf" />
      <ellipse cx="12" cy="16.2" rx="4.6" ry="3.6" fill="#eef0fc" />
      <circle cx="8.4" cy="11.4" r="1.25" fill="#ffffff" />
      <circle cx="15.6" cy="11.4" r="1.25" fill="#ffffff" />
      <ellipse cx="12" cy="14.6" rx="1.7" ry="1.2" fill="#2b2f6b" />
      <path d="M10.4 17.2 Q12 18.6 13.6 17.2" stroke="#2b2f6b" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}
