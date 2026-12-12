'use client';

import { useState } from 'react';
import Image from 'next/image';

/**
 * Hero plated dish centerpiece.
 * Attempts to load a transparent cutout at /images/hero-dish-cutout.png,
 * falling back cleanly to /images/recipe-tomato-rice.webp if the cutout asset
 * has not been supplied yet.
 */
export function HeroDishCutout() {
  const [src, setSrc] = useState('/images/hero-dish-cutout.png');
  const isFallback = src !== '/images/hero-dish-cutout.png';

  return (
    <div className="hero-dish-float relative z-20 flex items-center justify-center">
      {/* Grounded contact shadow from top-left key light */}
      <div
        aria-hidden="true"
        className="absolute -bottom-5 h-7 w-44 rounded-full bg-black/35 blur-md sm:w-56 dark:bg-black/65"
      />

      <div
        className={`relative h-52 w-52 sm:h-68 sm:w-68 md:h-76 md:w-76 ${
          isFallback
            ? 'overflow-hidden rounded-full ring-1 ring-black/10 shadow-[0_28px_50px_-14px_rgba(0,0,0,0.45)] dark:ring-white/15'
            : 'drop-shadow-[0_28px_36px_rgba(0,0,0,0.4)]'
        }`}
      >
        <Image
          src={src}
          alt="Plated Indian rice dish"
          fill
          priority
          sizes="(max-width: 640px) 208px, (max-width: 768px) 272px, 304px"
          onError={() => {
            if (src !== '/images/recipe-tomato-rice.webp') {
              setSrc('/images/recipe-tomato-rice.webp');
            }
          }}
          className="object-cover"
        />
        {/* Single top-left directional key-light highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.28)_0%,rgba(255,255,255,0)_52%)]"
        />
      </div>
    </div>
  );
}
