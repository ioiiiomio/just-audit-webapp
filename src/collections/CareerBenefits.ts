// src/collections/CareerBenefits.ts
import type { CollectionConfig } from "payload";
import { validateIcon } from "@/hooks/validate-icon";

export const CareerBenefits: CollectionConfig = {
  slug: "career-benefits",
  admin: {
    useAsTitle: "title",
    defaultColumns: ["order", "icon", "title"],
    group: "Pages",
  },
  access: {
    read: () => true,
  },
  hooks: {
    beforeValidate: [validateIcon()],
  },
  fields: [
    {
      name: "order",
      type: "number",
      required: true,
      defaultValue: 0,
    },
    {
      name: "icon",
      type: "text",
      required: true,
      admin: {
        description:
          "Icon name from lucide.dev/icons, e.g. TrendingUp or graduation-cap.",
      },
    },
    {
      name: "title",
      type: "text",
      localized: true,
    },
    {
      name: "description",
      type: "textarea",
      localized: true,
    },
  ],
};
