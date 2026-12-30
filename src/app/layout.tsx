import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { getBlogPosts } from "@/lib/blog";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Analytics } from "@/components/analytics";
import { VisitTracker } from "@/components/visit-tracker";
import { PromoBubble } from "@/components/promo-bubble";
import { StructuredData } from "@/components/structured-data";
import { Snowfall } from "@/components/festive";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  // DreamCraft Studio on dreamcraftstudio.co.uk; neversettlesaga.com 301s here.
  // Lithophane lamps were dropped from every line below: the catalogue has no
  // such category, and a title promising stock we do not carry is the same
  // drift that once made the homepage category cards link to nothing.
  title: {
    default: "DreamCraft Studio | Personalised Gifts Handmade in London",
    template: "%s | DreamCraft Studio",
  },
  description:
    "London studio making personalised gifts by hand: 3D printed pieces, resin charms, sublimation mugs and tote bags, and custom stationery. Made to order, made to keep.",
  keywords: [
    "personalised gifts",
    "3D printed gifts",
    "resin keyrings",
    "sublimation mugs",
    "custom stationery",
    "handmade London",
    "personalised gifts UK",
  ],
  openGraph: {
    title: "DreamCraft Studio | Personalised Gifts Handmade in London",
    description:
      "3D printed, resin, sublimation and stationery — personalised by hand in London.",
    url: "https://dreamcraftstudio.co.uk",
    siteName: "DreamCraft Studio",
    locale: "en_GB",
    type: "website",
    // Without this the link preview in WhatsApp and Instagram was text only,
    // while twitter.card already promised a large image. 1200x630 is the size
    // both expect; anything else gets cropped by somebody.
    images: [
      {
        url: "https://dreamcraftstudio.co.uk/images/og-share.jpg",
        width: 1200,
        height: 630,
        alt: "DreamCraft Studio — sublimation, 3D, resin and stationery, personalised by hand in London",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DreamCraft Studio | Personalised Gifts, London",
    description:
      "3D printed, resin, sublimation and stationery — personalised by hand in London.",
    images: ["https://dreamcraftstudio.co.uk/images/og-share.jpg"],
  },
  robots: { index: true, follow: true },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const showBlog = (await getBlogPosts()).length > 0;
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-surface text-foreground`}
      >
        <Analytics />
        <VisitTracker />
        <StructuredData />
        <Header showBlog={showBlog} />
        <main className="min-h-screen">{children}</main>
        <Footer />
        <PromoBubble />
        {/* Christmas snow — dates in src/lib/festive.ts, off outside them. */}
        <Snowfall />
      </body>
    </html>
  );
}
