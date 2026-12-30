"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag, Menu, X } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { FairyLights, SantaHat } from "@/components/festive";

const allNavLinks = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

export function Header({ showBlog }: { showBlog: boolean }) {
  // An empty Journal in the menu reads as an abandoned shop.
  const navLinks = allNavLinks.filter((l) => showBlog || l.href !== "/blog");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count } = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          scrolled
            ? "bg-surface/95 backdrop-blur-xl border-b border-brand-500/10 shadow-lg shadow-ink/20"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-3 group">
              <span className="relative shrink-0">
                <Image
                  src="/images/dreamcraft-logo.jpg"
                  alt="DreamCraft Studio"
                  width={44}
                  height={44}
                  // The badge is circular inside a square file: rounded-full crops
                  // the pale corners instead of parking them on the cream header.
                  className="rounded-full ring-1 ring-surface-line/60 group-hover:shadow-lg group-hover:shadow-brand-500/30 transition-all duration-300"
                />
                {/* Christmas only — dates in src/lib/festive.ts. */}
                <SantaHat className="-top-2.5 -left-2.5 w-8 -rotate-[18deg] drop-shadow-sm" />
              </span>
              {/* The name shows from the narrowest screen up: most visitors
                  arrive from Instagram, where they have just read what we make,
                  and a bare badge here throws that away. The trade line needs
                  more room, so it waits for lg. */}
              <div className="flex flex-col leading-none">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight text-foreground">
                  DreamCraft Studio
                </span>
                <span className="hidden lg:block font-display text-[10px] font-semibold tracking-[0.16em] uppercase text-brand-600 mt-1">
                  3D · Resin · Sublimation · Stationery
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="relative px-4 py-2 text-sm text-ink-muted hover:text-brand-600 transition-colors duration-300 group"
                >
                  {link.label}
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[2px] w-0 bg-gradient-to-r from-brand-500/0 via-brand-500 to-brand-500/0 group-hover:w-4/5 transition-all duration-400 ease-out" />
                </Link>
              ))}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Link
                href="/cart"
                className="relative p-2.5 rounded-full text-ink-muted hover:text-brand-600 hover:bg-brand-500/10 transition-all duration-300"
                aria-label="Shopping bag"
              >
                <ShoppingBag className="w-5 h-5" />
                {count > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-brand-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg shadow-brand-500/30"
                  >
                    {count}
                  </motion.span>
                )}
              </Link>
              <button
                className="lg:hidden p-2.5 rounded-full text-ink-muted hover:text-brand-600 hover:bg-brand-500/10 transition-all duration-300"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
        <FairyLights />
      </header>

      {/* Full-screen mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[100] bg-surface/98 backdrop-blur-2xl lg:hidden"
          >
            {/* Close button */}
            <div className="absolute top-4 right-4">
              <button
                className="p-3 rounded-full text-ink-muted hover:text-brand-600 hover:bg-brand-500/10 transition-colors"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Center content */}
            <div className="flex flex-col items-center justify-center h-full">
              {/* Logo */}
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="mb-12"
              >
                <Image
                  src="/images/dreamcraft-logo.jpg"
                  alt="DreamCraft Studio"
                  width={72}
                  height={72}
                  className="rounded-full shadow-lg shadow-brand-500/20 mx-auto"
                />
                <p className="mt-3 text-center font-display text-lg font-bold tracking-tight text-foreground">
                  DreamCraft Studio
                </p>
                <p className="mt-1 text-center font-display text-[10px] font-semibold tracking-[0.16em] uppercase text-brand-600">
                  3D · Resin · Sublimation · Stationery
                </p>
              </motion.div>

              {/* Nav links */}
              <nav className="flex flex-col items-center gap-2">
                {navLinks.map((link, i) => (
                  <motion.div
                    key={link.href}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.06 }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="block px-8 py-3 text-2xl font-display font-semibold text-ink-muted hover:text-brand-600 transition-colors text-center"
                    >
                      {link.label}
                    </Link>
                  </motion.div>
                ))}
              </nav>

              {/* Footer info */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="absolute bottom-8 text-xs text-ink-soft tracking-widest uppercase"
              >
                Handmade in London
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
