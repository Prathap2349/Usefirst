import Image from 'next/image';

interface HeroDishCutoutProps {
  hasCustomCutout?: boolean;
}

/**
 * Hero plated dish centerpiece.
 * Renders /images/hero-dish-cutout.png when supplied on disk,
 * otherwise uses /images/recipe-tomato-rice.webp without triggering a 404.
 */
export function HeroDishCutout({ hasCustomCutout = false }: HeroDishCutoutProps) {
  const src = hasCustomCutout
    ? '/images/hero-dish-cutout.png'
    : '/images/recipe-tomato-rice.webp';

  return (
    <div className="hero-dish-float relative z-20 flex items-center justify-center">
      {/* Grounded contact shadow from top-left key light */}
      <div
        aria-hidden="true"
        className="absolute -bottom-5 h-7 w-44 rounded-full bg-black/35 blur-md sm:w-56 dark:bg-black/65"
      />

      <div
        className={`relative h-52 w-52 sm:h-64 sm:w-64 md:h-72 md:w-72 ${
          !hasCustomCutout
            ? 'overflow-hidden rounded-full ring-1 ring-black/10 shadow-[0_28px_50px_-14px_rgba(0,0,0,0.45)] dark:ring-white/15'
            : 'drop-shadow-[0_28px_36px_rgba(0,0,0,0.4)]'
        }`}
      >
        <Image
          src={src}
          alt="Plated Indian rice dish"
          width={288}
          height={288}
          priority
          sizes="(max-width: 640px) 208px, (max-width: 768px) 256px, 288px"
          className="h-full w-full object-cover"
        />
        {/* Single top-left directional key-light highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0)_50%)]"
        />
      </div>
    </div>
  );
}
