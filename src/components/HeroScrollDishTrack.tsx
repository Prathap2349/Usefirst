'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface HeroScrollDishTrackProps {
  hasCustomCutout?: boolean;
}

const HERO_DISHES = [
  {
    src: '/images/recipe-tomato-rice.webp',
    alt: 'Tomato Rice (Thakkali Sadam)',
    label: 'Tomato Rice',
  },
  {
    src: '/images/hero-chicken-biryani.jpg',
    alt: 'South Indian Chicken Biryani',
    label: 'Chicken Biryani',
  },
  {
    src: '/images/hero-dosa.jpg',
    alt: 'Crispy Masala Dosa with Chutneys and Sambar',
    label: 'Masala Dosa',
  },
  {
    src: '/images/hero-parotta.jpg',
    alt: 'Flaky Malabar Parotta with Salna',
    label: 'Parotta',
  },
  {
    src: '/images/recipe-aloo-palak.webp',
    alt: 'Aloo Palak (Spinach & Potato)',
    label: 'Aloo Palak',
  },
  {
    src: '/images/recipe-dal-tadka.webp',
    alt: 'Homestyle Dal Tadka',
    label: 'Dal Tadka',
  },
  {
    src: '/images/recipe-egg-bhurji.webp',
    alt: 'Indian Masala Egg Bhurji',
    label: 'Egg Bhurji',
  },
  {
    src: '/images/hero-healthy-bowl.jpg',
    alt: 'Healthy Steamed Idli, Sprouts & Vegetable Sambar Bowl',
    label: 'Healthy Idli & Sambar Bowl',
  },
];

export function HeroScrollDishTrack({
  hasCustomCutout = false,
}: HeroScrollDishTrackProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);

  const dishes = hasCustomCutout
    ? [
        {
          src: '/images/hero-dish-cutout.png',
          alt: 'Plated Indian rice dish',
          label: 'UseFirst Dish',
        },
        ...HERO_DISHES.slice(1),
      ]
    : HERO_DISHES;

  useEffect(() => {
    const updateProgress = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 0) {
        setProgress(0);
        return;
      }
      const raw = -rect.top / scrollable;
      setProgress(Math.max(0, Math.min(1, raw)));
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  // Maps scroll progress [0..1] to active floating dish index [0..dishes.length - 1]
  const activeIndex = progress * (dishes.length - 1);

  return (
    <div ref={wrapperRef} className="relative h-[300vh]">
      <section
        aria-label="UseFirst introduction"
        className="hero-page-enter sticky top-0 mx-auto flex min-h-screen max-w-7xl flex-col justify-between overflow-x-clip px-4 pt-4 pb-8 sm:px-6 lg:px-8"
      >
        {/* Top corner callouts */}
        <div className="flex items-start justify-between gap-4 text-xs font-medium text-[#373E39] dark:text-white/95">
          <span>2 servings per recipe</span>
          <span lang="ta">English + தமிழ்</span>
        </div>

        {/* Edge-to-edge headline behind centered 3D dish track */}
        <div className="relative my-auto flex flex-col items-center justify-center py-8">
          <h1 className="font-editorial hero-metallic-sweep relative z-10 w-full select-none text-center text-[clamp(4.25rem,18vw,13.5rem)] leading-[0.88] font-extrabold tracking-[-0.04em] text-[#111512] dark:text-white">
            UseFirst
          </h1>

          {/* 3D Scroll-Driven Right-to-Left Dish Track */}
          <div
            className="relative z-20 -mt-16 flex h-56 w-full items-center justify-center sm:-mt-24 sm:h-68 md:-mt-28 md:h-76"
            style={{ perspective: '1100px' }}
          >
            {dishes.map((dish, idx) => {
              const offset = idx - activeIndex;
              const absOffset = Math.abs(offset);
              // Hide far offscreen items slightly for cleaner depth
              const opacity = Math.max(0, 1 - absOffset * 0.42);
              const scale = Math.max(0.68, 1 - absOffset * 0.18);
              const rotateY = Math.max(-28, Math.min(28, offset * -14));
              const translateX = offset * 310;
              const translateZ = -absOffset * 90;
              const zIndex = 30 - Math.round(absOffset * 10);

              return (
                <div
                  key={dish.src}
                  className="absolute flex flex-col items-center justify-center transition-transform duration-75 ease-out will-change-transform"
                  style={{
                    transform: `translate3d(${translateX}px, 0, ${translateZ}px) scale(${scale}) rotateY(${rotateY}deg)`,
                    opacity,
                    zIndex,
                    pointerEvents: absOffset < 0.5 ? 'auto' : 'none',
                  }}
                >
                  {/* Grounded 3D shadow */}
                  <div
                    aria-hidden="true"
                    className="absolute -bottom-5 h-7 w-44 rounded-full bg-black/40 blur-md sm:w-56 dark:bg-black/75"
                  />

                  <div className="relative h-52 w-52 overflow-hidden rounded-full ring-1 ring-black/15 shadow-[0_28px_56px_-12px_rgba(0,0,0,0.48)] sm:h-64 sm:w-64 md:h-72 md:w-72 dark:ring-white/25 dark:shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85)]">
                    <Image
                      src={dish.src}
                      alt={dish.alt}
                      width={288}
                      height={288}
                      priority={idx === 0}
                      quality={90}
                      sizes="(max-width: 640px) 208px, (max-width: 768px) 256px, 288px"
                      className="h-full w-full object-cover contrast-[1.03] saturate-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0)_50%)]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom corner callouts + single frosted-glass dock */}
        <div className="space-y-6">
          <div className="flex flex-col items-center justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/80 p-1.5 shadow-lg backdrop-blur-md transition duration-200 dark:border-white/20 dark:bg-white/[0.07]">
              <Link
                href="/app"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#1B4332] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition duration-200 hover:bg-[#143325] dark:bg-[#2E6F51] dark:shadow-[0_0_24px_rgba(46,111,81,0.4)] dark:hover:bg-[#367E5D]"
              >
                Start cooking
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-xs font-semibold text-[#111512] transition duration-200 hover:bg-black/5 dark:text-white dark:hover:bg-white/10"
              >
                How it works
              </a>
            </div>
          </div>

          <div className="flex items-end justify-between gap-4 text-xs font-medium text-[#373E39] dark:text-white/95">
            <span>Works without sign-up</span>
            <span>Gemini with Groq backup</span>
          </div>
        </div>
      </section>
    </div>
  );
}
