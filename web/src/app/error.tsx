"use client";

import { useEffect } from "react";

import { Logo } from "@/components/Logo";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="shell max-w-[640px] pt-16 sm:pt-28">
      <Logo scale={6} className="mb-8" />
      <h1 className="h1">This page didn&rsquo;t load</h1>
      <p className="mb-8 mt-4 text-soft">Try again. If it keeps failing, reload the page.</p>
      <button type="button" onClick={reset} className="control">
        Try again
      </button>
    </main>
  );
}
