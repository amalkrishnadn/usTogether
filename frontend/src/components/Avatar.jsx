import { useState } from 'react';

export default function Avatar({ name = '', src = '', size = 'md', tone = 'taupe' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const initials = (name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

  const sizeClasses = {
    xs: 'h-7 w-7 text-xs',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-20 w-20 text-xl',
  };

  const toneClasses =
    tone === 'blush'
      ? 'bg-blush-light text-ink border-blush/40'
      : 'bg-taupe-light text-ink border-sand';

  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className={`${sizeClasses[size]} rounded-full object-cover border border-sand shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClasses[size]} ${toneClasses} rounded-full border flex items-center justify-center font-medium shrink-0`}
    >
      {initials}
    </div>
  );
}
