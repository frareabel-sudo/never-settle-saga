"use client";

import { motion } from "framer-motion";
import { useFestive } from "@/components/festive";

const items = [
  "HANDMADE IN LONDON",
  "PERSONALISED GIFTS",
  "3D PRINTED",
  "LASER ENGRAVED",
  "MADE TO ORDER",
  "FREE UK SHIPPING OVER £50",
];

const separator = " · ";

export function Marquee() {
  // Christmas lines while the festive window is open (src/lib/festive.ts).
  const festive = useFestive();
  const text = (festive?.marquee ?? items).join(separator) + separator;
  return (
    <div className="relative overflow-hidden bg-surface border-y border-brand-500/10 py-3">
      <div className="flex whitespace-nowrap">
        <motion.div
          className="flex shrink-0"
          animate={{ x: [0, -50 * text.length] }}
          transition={{
            x: {
              repeat: Infinity,
              repeatType: "loop",
              duration: text.length * 0.4,
              ease: "linear",
            },
          }}
        >
          {[...Array(6)].map((_, i) => (
            <span
              key={i}
              className="text-sm font-medium tracking-[0.2em] text-brand-600 mx-0"
            >
              {text}
            </span>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
