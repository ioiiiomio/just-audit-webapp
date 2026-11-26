import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import {
  Montserrat,
  Montserrat_Alternates,
  Cormorant,
} from "next/font/google";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { ScrollToTopButton } from "@/components/ui/scroll-to-top-button";
import React from "react";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import "./globals.css";

import { CookieConsent } from "@/components/cookie-consent";
import { Footer } from "@/components/layout/footer";

const playfair = Cormorant({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400"],
  variable: "--font-playfair",
  display: "swap",
});
const montserrat = Montserrat({
  subsets: ["latin", "cyrillic"],
  variable: "--font-montserrat",
  display: "swap",
});
const montserratAlt = Montserrat_Alternates({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-montserrat-alt",
  display: "swap",
});

const ICONS: Metadata["icons"] = {
  icon: [
    { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    {
      url: "/icons/android-chrome-192x192.png",
      sizes: "192x192",
      type: "image/png",
    },
    {
      url: "/icons/android-chrome-512x512.png",
      sizes: "512x512",
      type: "image/png",
    },
  ],
  shortcut: "/icons/favicon.ico",
  apple: "/icons/apple-touch-icon.png",
};

const SITE_TITLE: Record<string, string> = {
  ru: 'ТОО "JUST audit"',
  kz: 'ЖШС "JUST audit"',
  en: '"JUST audit" LLP',
};

export async function generateMetadata({
                                         params,
                                       }: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  return {
    title: {
      default: SITE_TITLE[locale] ?? SITE_TITLE.ru,
      // Subpages that set their own title get the brand name appended,
      // e.g. "Семинары | ТОО "JUST audit"". Remove this line if subpage
      // titles already include the brand name, or it will appear twice.
      template: `%s | ${SITE_TITLE[locale] ?? SITE_TITLE.ru}`,
    },
    icons: ICONS,
    manifest: "/icons/site.webmanifest",
  };
}

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

// URL segment stays "kz", but the HTML lang attribute must be a valid
// BCP 47 code: Kazakh is "kk" ("kz" is the country code, not a language).
const HTML_LANG: Record<string, string> = { ru: "ru", kz: "kk", en: "en" };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  // Must run before any other next-intl call in this layout.
  // Without it next-intl reads the locale from request headers,
  // which forces every page under [locale] into dynamic rendering.
  setRequestLocale(locale);

  const messages = await getMessages({ locale });
  const t = await getTranslations({ locale, namespace: "cookies" });

  return (
      <html lang={HTML_LANG[locale] ?? locale} data-scroll-behavior="smooth">
      <body
          className={`${playfair.variable} ${montserrat.variable} ${montserratAlt.variable} flex min-h-dvh flex-col bg-brand-milk font-body text-brand-black antialiased`}
      >
      <NextIntlClientProvider locale={locale} messages={messages}>
        <Navbar locale={locale as Locale} />
        <ScrollToTopButton />
        {/* Grows to fill the viewport, so the footer always sits at the very bottom */}
        <div className="flex-1">{children}</div>
        <Footer locale={locale as Locale} />
        <CookieConsent
            locale={locale}
            labels={{
              message: t("message"),
              policyLinkText: t("policyLinkText"),
              accept: t("accept"),
              decline: t("decline"),
            }}
        />
      </NextIntlClientProvider>
      </body>
      </html>
  );
}

/*
  Built by Zhaniya Koshkimbayeva
  github: github.com/ioiiiomio
*/