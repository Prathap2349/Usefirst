import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UseFirst — Indian Kitchen & Recipe Companion',
    short_name: 'UseFirst',
    description:
      'AI suggests. Our engine checks. Manage your pantry, plan meals, and discover verified recipes.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#F7F3EA',
    theme_color: '#204B38',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
