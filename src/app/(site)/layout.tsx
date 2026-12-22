import { SiteChrome } from "@/components/layout/site-chrome";

export const instant = true;

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteChrome>{children}</SiteChrome>;
}
