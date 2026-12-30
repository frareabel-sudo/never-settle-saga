"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Newsletter sign-up. There is no mailing-list service yet, so each sign-up is
 * emailed to the helpdesk through the contact route and added by hand.
 */
export function NewsletterForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "failed">("idle");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Newsletter sign-up",
          email,
          subject: "Newsletter sign-up",
          message: `Please add ${email} to the newsletter.`,
        }),
      });
      setStatus(res.ok ? "done" : "failed");
    } catch {
      setStatus("failed");
    }
  }

  if (status === "done") {
    return (
      <p role="status" className="font-medium text-brand-600">
        Thank you! You&apos;re on the list.
      </p>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
        <Input
          name="email"
          type="email"
          aria-label="Email"
          placeholder="your@email.com"
          maxLength={254}
          className="flex-1"
          required
        />
        <Button type="submit" disabled={status === "sending"} className="whitespace-nowrap">
          {status === "sending" ? "Sending…" : "Subscribe"}
        </Button>
      </form>
      {status === "failed" && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          That didn&apos;t go through. Please try again, or email helpdesk@dreamcraftstudio.co.uk.
        </p>
      )}
    </>
  );
}
