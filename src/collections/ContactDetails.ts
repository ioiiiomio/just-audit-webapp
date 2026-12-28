import type { CollectionConfig } from "payload";
import { parseCoordinates } from "@/lib/map-coordinates";

export const ContactDetails: CollectionConfig = {
  slug: "contact-details",
  admin: {
    description:
      "Contact info & social links shown in the footer. Add or remove as many as you want — order controls display sequence.",
    useAsTitle: "value",
    defaultColumns: ["type", "value", "order"],
  },
  access: {
    read: () => true,
  },
  fields: [
    {
      name: "type",
      type: "select",
      required: true,
      options: [
        { label: "Address", value: "address" },
        { label: "Phone", value: "phone" },
        { label: "Email", value: "email" },
        { label: "WhatsApp", value: "whatsapp" },
        { label: "Telegram", value: "telegram" },
        { label: "Instagram", value: "instagram" },
        { label: "LinkedIn", value: "linkedin" },
        { label: "Website", value: "website" },
        { label: "Other", value: "other" },
      ],
    },
    {
      name: "value",
      type: "text",
      admin: {
        description:
          "Raw value used to build the link: phone number, email, @username, or full URL. Not used for Address type.",
        condition: (_, siblingData) => siblingData?.type !== "address",
      },
    },
    {
      name: "addressValue",
      type: "text",
      localized: true,
      admin: {
        description: "Full address text (only used when Type = Address)",
        condition: (_, siblingData) => siblingData?.type === "address",
      },
    },
    {
      name: "mapCoordinates",
      type: "text",
      admin: {
        placeholder: "51.118449, 71.414349",
        description:
          "Latitude, longitude — copy from Yandex Maps or 2GIS. Puts this office on the map in the contact section; leave empty to keep it off the map.",
        condition: (_, siblingData) => siblingData?.type === "address",
      },
      validate: (value: string | null | undefined) =>
        !value?.trim() ||
        parseCoordinates(value) !== null ||
        "Use latitude, longitude, e.g. 51.118449, 71.414349",
    },
    {
      name: "order",
      type: "number",
      defaultValue: 0,
      admin: {
        description: "Lower numbers appear first",
      },
    },
  ],
};
