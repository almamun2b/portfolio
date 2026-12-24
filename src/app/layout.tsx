import type { Metadata, Viewport } from "next";
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Bengali,
  Space_Grotesk,
} from "next/font/google";
import { SIDEBAR_INIT_SCRIPT } from "@/components/admin/sidebar-init";
import { BLOG_LANGUAGE_INIT_SCRIPT } from "@/components/blog/blog-language-init";
import { MOTION_INIT_SCRIPT } from "@/components/layout/motion-init";
import { InlineScript } from "@/components/layout/inline-script";
import { FILTER_INIT_SCRIPT } from "@/components/ui/category-filter-init";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { brand } from "@/lib/brand-colors";
import { personJsonLd, serializeJsonLd, websiteJsonLd } from "@/lib/jsonld";
import { site, siteDescription } from "@/lib/site";
import {
  getCareerStats,
  getExperience,
  getProfile,
  getSocials,
} from "@/server/modules/content/profile.service";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-space-grotesk",
});

// Only used for small labels and code: not worth a preload.
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
  preload: false,
});

// Bengali letters only: the fonts above have none. The browser downloads it on
// pages that use them, so it is not worth a preload.
const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  display: "swap",
  variable: "--font-noto-sans-bengali",
  preload: false,
});

const INIT_SCRIPT = [
  MOTION_INIT_SCRIPT,
  SIDEBAR_INIT_SCRIPT,
  FILTER_INIT_SCRIPT,
  BLOG_LANGUAGE_INIT_SCRIPT,
].join(";");

export async function generateMetadata(): Promise<Metadata> {
  const { years } = await getCareerStats();
  const description = siteDescription(years);
  return {
    metadataBase: new URL(site.url),
    title: { default: site.title, template: `%s · ${site.name}` },
    description: description,
    applicationName: site.name,
    authors: [{ name: site.name, url: site.url }],
    creator: site.name,
    keywords: [
      "Md Abdul Mamun",
      "full-stack software engineer",
      "React developer",
      "Next.js developer",
      "Node.js developer",
      "Shopify app developer",
      "PostgreSQL",
      "Bangladesh",
    ],
    // No canonical or og:url here: they'd be inherited by the 404 page. Each
    // page sets its own through pageMetadata().
    openGraph: {
      type: "profile",
      siteName: site.name,
      title: site.title,
      description: description,
      locale: site.locale,
    },
    twitter: {
      card: "summary_large_image",
      title: site.title,
      description: description,
      site: site.twitter,
      creator: site.twitter,
    },
    verification: { google: site.googleSiteVerification },
  };
}

// Matches --background for the default (dark) theme. The theme is a class,
// not a media query, so ThemeToggle updates the meta when it switches.
export const viewport: Viewport = {
  themeColor: brand.themeColor,
  colorScheme: "dark light",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [profile, socials, experience] = await Promise.all([
    getProfile(),
    getSocials(),
    getExperience(),
  ]);
  const fonts = `${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${notoSansBengali.variable}`;

  return (
    <html lang="en" className={`dark ${fonts}`} suppressHydrationWarning>
      <body>
        {/* A plain inline script: it runs while the page is being read, before
            anything is drawn. next/script would wait for Next's own files. */}
        <InlineScript html={INIT_SCRIPT} />
        <ThemeProvider>{children}</ThemeProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd([
              personJsonLd(profile, socials, experience),
              websiteJsonLd(),
            ]),
          }}
        />
      </body>
    </html>
  );
}
