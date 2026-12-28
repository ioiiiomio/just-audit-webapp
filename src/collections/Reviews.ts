import type { CollectionConfig } from "payload";

/** Client reviews (letter scans / screenshots) for the homepage carousel under Services. */
export const Reviews: CollectionConfig = {
  slug: "reviews",
  admin: {
    defaultColumns: ["service", "image", "order", "updatedAt"],
    description:
      "Shown on the homepage below Services: the first 20 by order. With no reviews the section is hidden.",
  },
  defaultSort: "order",
  access: {
    read: () => true,
  },
  fields: [
    {
      name: "service",
      type: "relationship",
      relationTo: "services",
      required: true,
      admin: { description: "Its title is shown on the review card." },
    },
    {
      name: "image",
      type: "upload",
      relationTo: "media",
      required: true,
      filterOptions: { mimeType: { contains: "image" } },
      admin: {
        description: "Photo or scan of the review (JPG, PNG, WebP). Opens full size on click.",
      },
    },
    {
      name: "order",
      type: "number",
      defaultValue: 0,
      admin: { position: "sidebar", description: "Lower numbers appear first" },
    },
  ],
};
