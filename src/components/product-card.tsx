"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ShoppingBag, Eye, Star, Bell } from "lucide-react";
import { Product } from "@/lib/data";
import { formatPrice } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { useCart } from "@/hooks/use-cart";
interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { addItem } = useCart();
  const isComingSoon = product.status === "coming-soon";
  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const soldOut = hasVariants
    ? product.variants!.every((v) => !v.active || v.stock === 0)
    : product.stock === 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
      className="group relative bg-surface-card rounded-lg overflow-hidden border border-surface-line/30 hover:border-brand-500/30 transition-all duration-500"
    >
      {/* Image */}
      <div className="relative aspect-square overflow-hidden">
        <Link
          href={`/shop/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 z-10 block"
        >
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            className={`object-cover group-hover:scale-105 transition-transform duration-700 ${isComingSoon ? "opacity-70" : ""}`}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        </Link>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20" />

        {/* Status badge */}
        <div className="pointer-events-none absolute top-3 left-3 flex gap-2 z-30">
          {/* No "Available" badge: it appeared on every purchasable product, so
              it told the customer nothing and covered the artwork on all 50+
              cards. Only badges that distinguish one product from another earn
              a place on top of the photo. */}
          {isComingSoon ? (
            <Badge variant="amber">Coming Soon</Badge>
          ) : soldOut ? (
            <Badge variant="amber">Sold out</Badge>
          ) : (
            product.badge && <Badge variant="amber">{product.badge}</Badge>
          )}
        </div>

        {/* Quick actions overlay */}
        <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-30">
          <div className="flex gap-2">
            {isComingSoon ? (
              <Button
                size="sm"
                variant="outline"
                className="flex-1 gap-2 bg-surface-alt/80 backdrop-blur-sm border-brand-500/40 text-brand-600"
                onClick={(e) => {
                  e.preventDefault();
                  const email = prompt("Enter your email to be notified when this launches:");
                  if (email) {
                    window.location.href = `mailto:helpdesk@dreamcraftstudio.co.uk?subject=Notify Me: ${product.name}&body=Please notify me at ${email} when ${product.name} becomes available.`;
                  }
                }}
              >
                <Bell className="w-4 h-4" />
                Notify Me
              </Button>
            ) : hasVariants ? (
              <Link href={`/shop/${product.slug}`} className="flex-1">
                <Button size="sm" className="w-full gap-2">
                  <ShoppingBag className="w-4 h-4" />
                  Choose options
                </Button>
              </Link>
            ) : (
              <Button
                size="sm"
                className="flex-1 gap-2"
                disabled={soldOut}
                onClick={(e) => {
                  e.preventDefault();
                  addItem(product);
                }}
              >
                <ShoppingBag className="w-4 h-4" />
                {soldOut ? "Sold out" : "Add to Cart"}
              </Button>
            )}
            <Link href={`/shop/${product.slug}`}>
              <Button size="sm" variant="outline" className="gap-2">
                <Eye className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <p className="text-xs text-brand-600 uppercase tracking-wider mb-1">
          {product.category}
        </p>
        <Link href={`/shop/${product.slug}`}>
          <h3 className="font-display font-semibold text-foreground group-hover:text-brand-600 transition-colors line-clamp-1">
            {product.name}
          </h3>
        </Link>
        <p className="text-sm text-ink-muted mt-1 line-clamp-2">
          {product.description}
        </p>
        <div className="flex items-center justify-between mt-3">
          <div className="flex items-center gap-2">
            {isComingSoon ? (
              <span className="font-display font-bold text-brand-600 text-lg">
                {formatPrice(product.price)}
              </span>
            ) : (
              <>
                <span className="font-display font-bold text-brand-500 text-lg">
                  {formatPrice(product.price)}
                </span>
                {product.originalPrice && (
                  <span className="text-sm text-ink-soft line-through">
                    {formatPrice(product.originalPrice)}
                  </span>
                )}
              </>
            )}
          </div>
          {product.reviews > 0 && (
            <div className="flex items-center gap-1 text-xs text-ink-muted">
              <Star className="w-3.5 h-3.5 fill-brand-500 text-brand-500" />
              <span>{product.rating}</span>
              <span>({product.reviews})</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
