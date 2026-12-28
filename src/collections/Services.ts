import type { CollectionConfig } from "payload";
import { validateIcon } from "@/hooks/validate-icon";

/**
 * Editors have pasted whole URLs ("/ru/services/it-audit") into the slug.
 * Keep only the last path segment, lower-cased and hyphenated.
 */
export const normalizeServiceSlug = (value: unknown) =>
  typeof value === "string"
    ? (value.trim().replace(/\/+$/, "").split("/").pop() ?? "")
        .toLowerCase()
        .replace(/[\s_]+/g, "-")
    : value;

export const Services: CollectionConfig = {
  slug: "services",

  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "slug", "order", "updatedAt"],
  },

  access: {
    read: () => true,
  },

  hooks: {
    beforeValidate: [validateIcon()],
    // A review can't exist without its service, so remove them together
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({
          collection: "reviews",
          where: { service: { equals: id } },
          req,
        });
      },
    ],
  },

  fields: [
    {
      name: "title",
      type: "text",
      required: true,
      localized: true,
    },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      index: true,
      admin: {
        position: "sidebar",
        description: "Page address: tax-audit → /ru/services/tax-audit",
      },
      hooks: {
        beforeValidate: [({ value }) => normalizeServiceSlug(value)],
      },
      validate: (value: unknown) =>
        typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
          ? true
          : "Latin letters, digits and hyphens only, e.g. it-audit",
    },
    {
      name: "icon",
      type: "text",
      admin: {
        position: "sidebar",
        description:
          'Icon name from lucide.dev/icons, e.g. "ClipboardCheck" or "clipboard-check".',
      },
    },
    {
      name: "order",
      type: "number",
      defaultValue: 0,
      admin: {
        position: "sidebar",
        description: "Controls display order on the Services section",
      },
    },
    {
      name: "shortDescription",
      type: "textarea",
      localized: true,
      admin: {
        description: "Shown on the homepage card and at the top of the service page.",
      },
    },
    {
      type: "tabs",
      tabs: [
        {
          label: "Service page",
          description: "Content of /services/<slug>. Empty blocks are hidden.",
          fields: [
            {
              name: "heroImage",
              label: "Cover photo",
              type: "upload",
              relationTo: "media",
            },
            {
              name: "description",
              type: "richText",
              localized: true,
            },
            {
              name: "gallery",
              label: "Photos",
              type: "upload",
              relationTo: "media",
              hasMany: true,
              maxRows: 12,
            },
          ],
        },
      ],
    },
    {
      // Replaced by the Reviews collection. Kept only so its tables survive this
      // release: the running site still reads them until the new build is live.
      // Delete the field (and create a migration) in the next release.
      name: "reviews",
      type: "array",
      hidden: true,
      fields: [
        { name: "author", type: "text", required: true },
        { name: "role", type: "text", localized: true },
        { name: "text", type: "textarea", required: true, localized: true },
        { name: "rating", type: "number", min: 1, max: 5 },
      ],
    },
  ],
};
