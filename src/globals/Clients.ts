import type { GlobalConfig } from "payload";

/** Client logos on the homepage. Nothing is rendered while `enabled` is off. */
export const Clients: GlobalConfig = {
  slug: "clients",
  access: { read: () => true },
  fields: [
    {
      name: "enabled",
      label: "Show the Clients section on the site",
      type: "checkbox",
      defaultValue: false,
      admin: {
        description:
          "Untick to remove the section from the homepage completely. The companies below stay saved.",
      },
    },
    {
      name: "title",
      type: "text",
      localized: true,
      admin: { description: "Section heading, e.g. «Наши клиенты»" },
    },
    {
      name: "items",
      label: "Companies",
      labels: { singular: "Company", plural: "Companies" },
      type: "array",
      fields: [
        {
          name: "name",
          type: "text",
          required: true,
          localized: true,
        },
        {
          name: "logo",
          type: "upload",
          relationTo: "media",
          required: true,
          filterOptions: { mimeType: { contains: "image" } },
        },
      ],
    },
  ],
};
