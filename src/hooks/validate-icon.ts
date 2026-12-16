import { ValidationError } from "payload";
import type { CollectionBeforeValidateHook } from "payload";
import { resolveIcon, toIconName } from "@/lib/resolve-icon";

/**
 * Server-side check for free-text lucide icon fields, so a typo is rejected in
 * the admin instead of rendering an empty circle on the site. Runs as a hook
 * (server only) rather than a field validator, which would pull all of
 * lucide-react into the admin bundle.
 */
export const validateIcon =
  (field = "icon"): CollectionBeforeValidateHook =>
  ({ data, collection, req }) => {
    const value = data?.[field];
    if (typeof value !== "string" || !value.trim()) return data;

    if (!resolveIcon(value)) {
      throw new ValidationError({
        collection: collection.slug,
        errors: [
          {
            path: field,
            message: `Unknown icon "${value}". Use a name from lucide.dev/icons, e.g. Wrench or monitor-check.`,
          },
        ],
        req,
      });
    }
    // Store the canonical PascalCase name
    data![field] = toIconName(value);
    return data;
  };
