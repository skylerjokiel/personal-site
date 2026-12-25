import { inject, pageview } from '@vercel/analytics';

/** Starts Vercel Web Analytics, which counts visits without cookies. The local view isn't counted. */
export function startAnalytics() {
  if (import.meta.env.DEV) return;
  inject(
    {
      framework: 'astro',
      disableAutoTrack: true, // Desktop mode changes the address for more than page views, so `countView` decides.
      basePath: import.meta.env.PUBLIC_VERCEL_OBSERVABILITY_BASEPATH,
    },
    import.meta.env.PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG,
  );
  countView();
}

/** Counts a view of the page at the current address. */
export function countView() {
  if (import.meta.env.DEV) return;
  pageview({ route: location.pathname, path: location.pathname });
}
