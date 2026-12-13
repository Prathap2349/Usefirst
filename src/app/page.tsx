import fs from 'node:fs';
import path from 'node:path';
import { LandingPageClient } from '@/components/LandingPageClient';

export default function LandingPage() {
  const hasCustomCutout = fs.existsSync(
    path.join(process.cwd(), 'public', 'images', 'hero-dish-cutout.png')
  );
  return <LandingPageClient hasCustomCutout={hasCustomCutout} />;
}
