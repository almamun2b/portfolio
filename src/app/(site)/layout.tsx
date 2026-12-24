import { SiteChrome } from "@/components/layout/site-chrome";

// `instant = true` is on each page, not here: on a layout it also covers the
// pages below that say `instant = false` (the [slug] pages, which read their
// address and are prerendered in full), and Next reports an error on them.

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteChrome>{children}</SiteChrome>;
}
