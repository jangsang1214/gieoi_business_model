"use client";

import { useEffect } from "react";
import { trackActivity } from "@/components/activity-tracker";

/**
 * Exposure instrumentation: only records a candidate after at least half
 * of their card is on screen. Does not capture text, tags or sensitive data.
 * This is best-effort analytics, not a verified human-view signal.
 */
export function PeopleImpressionTracker({ userId }: { userId: string }) {
  useEffect(() => {
    const root = document.querySelector(".people-discovery-grid");
    if (!root || !("IntersectionObserver" in window)) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>(".people-discovery-card[data-person-id]")).slice(0,12);
    const seen = new Set<string>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const node = entry.target as HTMLElement;
        const candidate = node.dataset.personId;
        if (candidate && !seen.has(candidate)) {
          seen.add(candidate);
          void trackActivity(userId,"impression","profile",candidate,"people_discovery");
        }
        observer.unobserve(entry.target);
      }
    },{threshold:0.5});
    nodes.forEach(node=>observer.observe(node));
    return () => observer.disconnect();
  },[userId]);
  return null;
}
