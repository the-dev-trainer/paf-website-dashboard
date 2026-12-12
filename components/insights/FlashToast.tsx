"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useToast } from "./Toaster";

/** Shows a one-time confirmation passed in the URL after a redirect, then cleans the URL. */
export function FlashToast({ messages }: { messages: Record<string, string> }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const shown = useRef<string | null>(null);

  useEffect(() => {
    const key = Object.keys(messages).find((k) => params.has(k));
    if (!key || shown.current === key) return;
    shown.current = key;
    toast({ tone: "success", title: messages[key] });
    const next = new URLSearchParams(params.toString());
    next.delete(key);
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }, [params, messages, toast, router, pathname]);

  return null;
}
