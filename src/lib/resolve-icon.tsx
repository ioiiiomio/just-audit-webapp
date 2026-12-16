// src/lib/resolve-icon.tsx
import * as LucideIcons from "lucide-react";
import type { LucideIcon } from "lucide-react";

const icons = LucideIcons as unknown as Record<string, LucideIcon | undefined>;

/**
 * Accepts what editors actually type in the CMS: "Wrench", "wrench",
 * "monitor-check" (the slug shown on lucide.dev) or "monitor_check".
 */
export function toIconName(name: string): string {
  return name
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("");
}

export function resolveIcon(name?: string | null): LucideIcon | null {
  if (!name?.trim()) return null;
  const Icon = icons[name.trim()] ?? icons[toIconName(name)];
  return typeof Icon === "function" || typeof Icon === "object" ? Icon : null;
}
