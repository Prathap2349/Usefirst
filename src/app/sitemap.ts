import type { MetadataRoute } from 'next';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://usefirst.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    '',
    '/app',
    '/dashboard',
    '/history',
    '/planner',
    '/saved',
    '/settings',
    '/shopping',
    '/privacy',
    '/terms',
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    changeFrequency: route === '' || route === '/app' ? 'weekly' : 'monthly',
    priority: route === '' ? 1.0 : route === '/app' ? 0.9 : 0.6,
  }));
}
