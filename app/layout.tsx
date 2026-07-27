import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getDictionary } from "@/lib/i18n";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://culturepath.example";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "艺途 CulturePath｜艺术文化行业求职招聘平台",
    template: "%s｜艺途 CulturePath",
  },
  description:
    "面向艺术、文化、创意与遗产行业的薪酬透明求职招聘平台。搜索经审核职位，建立职业档案，管理招聘与申请。",
  applicationName: "艺途 CulturePath",
  keywords: ["艺术招聘", "文化行业职位", "创意工作", "博物馆招聘", "arts jobs", "culture careers"],
  authors: [{ name: "CulturePath" }],
  creator: "CulturePath",
  publisher: "CulturePath",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "艺途 CulturePath",
    title: "艺途 CulturePath｜艺术文化行业求职招聘平台",
    description: "让有意义的文化工作，被认真地看见。",
    locale: "zh_CN",
    alternateLocale: "en_US",
    images: [
      {
        url: "/og.png",
        width: 1536,
        height: 1024,
        alt: "艺途 CulturePath——艺术文化行业职业平台",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "艺途 CulturePath",
    description: "让有意义的文化工作，被认真地看见。",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
  themeColor: "#f3efe6",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale, dictionary } = await getDictionary();

  return (
    <html lang={locale}>
      <body>
        <a className="skip-link" href="#main-content">
          {dictionary.skip}
        </a>
        <SiteHeader dictionary={dictionary} locale={locale} />
        {children}
        <SiteFooter dictionary={dictionary} />
      </body>
    </html>
  );
}
