import path from "path";
import { fileURLToPath } from "url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import type { CollectionConfig, GlobalConfig } from "payload";
import { s3Storage } from "@payloadcms/storage-s3";
import sharp from "sharp";
import { Users } from "./collections/Users";
import { Media } from "./collections/Media";
import { Services } from "./collections/Services";
import { Certificates } from "./collections/Certificates";
import { Reviews } from "./collections/Reviews";
import { Interns } from "./globals/Interns";
import { SiteSettings } from "./globals/SiteSettings";
import { Hero } from "./globals/Hero";
import { About } from "./globals/About";
import { Approach } from "./globals/Approach";
import { TeamMembers } from "./globals/TeamMembers";
import { Projects } from "@/collections/Projects";
import { WhyUs } from "./globals/WhyUs";
import { Clients } from "./globals/Clients";
import { Submissions } from "./collections/Submissions";
import { Announcements } from "./collections/Announcements";
import { NavItems } from "./collections/NavItems";
import { Footer } from "./globals/Footer";
// pages
import { Careers } from "./globals/Careers";
import { CareerBenefits } from "./collections/CareerBenefits";
import { ContactDetails } from "./collections/ContactDetails";
import { Pages } from "./collections/Pages";

import { resendAdapter } from "@payloadcms/email-resend";

// edu section
import { EducationCategories } from "./collections/Education/EducationCategories";
import { EducationTopics } from "./collections/Education/EducationTopics";
import { EducationMaterials } from "./collections/Education/EducationMaterials";
import { EducationMaterialTypes } from "@/collections/Education/EducationMaterialTypes";

import {
  revalidateAfterChange,
  revalidateAfterDelete,
  revalidateGlobalAfterChange,
} from "@/hooks/revalidate";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

// Purge the frontend cache whenever content shown on the site changes.
const withRevalidate = (c: CollectionConfig): CollectionConfig => ({
  ...c,
  hooks: {
    ...c.hooks,
    afterChange: [...(c.hooks?.afterChange ?? []), revalidateAfterChange],
    afterDelete: [...(c.hooks?.afterDelete ?? []), revalidateAfterDelete],
  },
});

const withGlobalRevalidate = (g: GlobalConfig): GlobalConfig => ({
  ...g,
  hooks: {
    ...g.hooks,
    afterChange: [...(g.hooks?.afterChange ?? []), revalidateGlobalAfterChange],
  },
});

export default buildConfig({
  admin: {
    user: Users.slug,
    meta: {
      titleSuffix: " — Just Audit CMS",
    },
  },
  email: resendAdapter({
    defaultFromAddress: "no-reply@justaudit.kz", // домен нужно верифицировать в Resend
    defaultFromName: "Just Audit",
    apiKey: process.env.RESEND_API_KEY || "",
  }),
  collections: [
    // Not rendered on the site — no cache purge
    Users,
    Submissions, // form submissions; purging here would flush the cache on every contact form

    // Rendered on the site — purge on change/delete
    ...[
      Media,
      ContactDetails,
      Services,
      Reviews,
      Announcements,
      Certificates,
      NavItems,
      CareerBenefits,
      Projects,
      Pages, // remove the hooks from Pages.ts, otherwise they run twice
      EducationCategories,
      EducationTopics,
      EducationMaterials,
      EducationMaterialTypes,
    ].map(withRevalidate),
  ],
  globals: [
    SiteSettings,
    Hero,
    About,
    Approach,
    TeamMembers,
    WhyUs,
    Clients,
    Interns,
    Footer,
    Careers,
  ].map(withGlobalRevalidate),
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI,
    },
  }),
  sharp,
  // NOTE: 'kz' is used here as the projects's chosen URL/locale code for the
  // Kazakh-language version of the site (matching the next-intl routing
  // config), even though the strict ISO 639-1 code for Kazakh is 'kk'.
  // Keep this in sync with src/i18n/routing.ts.
  localization: {
    locales: ["ru", "kz", "en"],
    defaultLocale: "ru",
    fallback: true,
  },
  cors: [
    "https://justaudit.kz",
    "https://www.justaudit.kz",
    "https://stage.justaudit.kz", // VPS smoke-test host during the cutover
    "http://localhost:3000",
  ],
  csrf: [
    "https://justaudit.kz",
    "https://www.justaudit.kz",
    "https://stage.justaudit.kz",
    "http://localhost:3000",
  ],
  plugins: [
    ...(process.env.USE_R2_STORAGE === "true"
        ? [
          s3Storage({
            collections: {
              media: true,
            },
            bucket: process.env.R2_BUCKET || "",
            config: {
              endpoint: process.env.R2_ENDPOINT,
              region: "auto",
              credentials: {
                accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
                secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
              },
              forcePathStyle: true,
            },
          }),
        ]
        : []),
  ],
});