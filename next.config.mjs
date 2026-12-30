/**
 * Old product addresses, kept working after products were renamed (30 Dec 2026).
 * A product's address comes from its name, so every rename needs a line here.
 */
const renamedProducts = {
  "elegant-3d-printed-lipstick-organizer-stand":
    "lipstick-holder-keychain-with-bow-or-pearls",
  "card-holder-stand-for-yoto-player-3d-printed-card-storage-dock-kids-bedroom-and-playroom-organiser-rzkrrs":
    "card-holder-stand-for-yoto-player-two-tone-or-single-colour-3d-printed-card-storage-dock",
  "card-holder-stand-for-yoto-player-3d-printed-card-storage-dock-kids-bedroom-and-playroom-organiser":
    "card-holder-stand-for-yoto-player-scalloped-edge-3d-printed-card-storage-dock",
  "two-mug-one-box":
    "personalised-two-mug-gift-box",
  "card-3d-printed-card-organiser":
    "3d-printed-learning-card-organiser",
  "world-of-magic-to-your-christmas-tree":
    "world-of-magic-christmas-tree-decorations-set-of-9",
  "a-gift-that-says-more-than-words-zjonvo":
    "rose-teddy-luxury-gift-box-eva-foam-roses",
  "a-gift-that-says-more-than-words":
    "rose-teddy-luxury-gift-box-3d-printed",
  "baby-monthly-milestone-plaques-bulk-wholesale-2fdsnu":
    "baby-monthly-milestone-plaques-teddy-bear-bulk-wholesale",
  "baby-monthly-milestone-plaques-bulk-wholesale-hlvmtc":
    "baby-monthly-milestone-plaques-clouds-bulk-wholesale",
  "baby-monthly-milestone-plaques-bulk-wholesale":
    "baby-monthly-milestone-plaques-leaves-bows-bulk-wholesale",
  "heart-lipstick-holder-keychain-bulk-wholesale-niinom":
    "heart-lipstick-holder-keychain-with-flower-charm-bulk-wholesale",
  "heart-lipstick-holder-keychain-bulk-wholesale-t4lhfz":
    "heart-lipstick-holder-keychain-with-pom-pom-flower-charm-bulk-wholesale",
  "heart-lipstick-holder-keychain-bulk-wholesale":
    "heart-lipstick-holder-keychain-classic-bulk-wholesale",
  "rabbit-cookie-cutter-9pisdl":
    "easter-cookie-cutter-set-bunny-lamb-chick-carrot",
  "lipsticks-oya6jc":
    "lipstick-holder-keychain-with-pom-pom-flower-charm",
  "rabbit-cookie-cutter":
    "bunny-easter-egg-cookie-cutter-and-stamp-set",
  "lipsticks-beautifully":
    "lipstick-holder-keychain-heart-or-flower-pattern",
  "lipsticks":
    "lipstick-holder-keychain-with-flower-pearl-charm",
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      ...Object.entries(renamedProducts).map(([from, to]) => ({
        source: `/shop/${from}`,
        destination: `/shop/${to}`,
        permanent: true,
      })),
      // Renamed categories.
      ...[
        ["Cokkie cutter", "Cookie cutter"],
        ["Articulados", "Articulated toys"],
        ["Religioso", "Faith"],
      ].map(([from, to]) => ({
        source: "/shop",
        has: [{ type: "query", key: "category", value: from }],
        destination: `/shop?category=${encodeURIComponent(to)}`,
        permanent: true,
      })),
    ];
  },
  images: {
    // Vercel's image optimiser is metered: once the plan's quota runs out every
    // /_next/image request returns 402 and product photos break site-wide
    // (Dec 2026). Serve the originals straight from Azure Blob / Unsplash
    // instead — they are already web-sized JPEG/WebP.
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "nssstorage2026.blob.core.windows.net" },
    ],
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      // Stripe.js + GA4 inline snippets
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://images.unsplash.com https://nssstorage2026.blob.core.windows.net https://www.google-analytics.com",
      "font-src 'self' data:",
      "connect-src 'self' https://api.stripe.com https://www.google-analytics.com https://*.google-analytics.com https://stats.g.doubleclick.net",
      "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;
