import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions, custom orders or bulk gifts? Get in touch with DreamCraft Studio in London.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
