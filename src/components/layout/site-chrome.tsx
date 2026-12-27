import type { ReactNode } from "react";
import { SiteBackground } from "@/components/effects/background/site-background";
import { SmoothScroll } from "@/components/effects/smooth-scroll";
import { FloatingActions } from "@/components/widgets/floating-actions";
import { getBackground } from "@/server/modules/content/profile.service";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Header, main landmark, footer, and the animated background for every public page. */
export async function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      {/* The browser draws nothing until it has read down to #page-end. Drawn
          in parts, a long page kept growing under the scrollbar on a reload.
          React moves the link into <head>; browsers without it ignore it. */}
      <link rel="expect" href="#page-end" blocking="render" />
      <a
        href="#main"
        className="fixed top-3 left-3 z-[100] -translate-y-24 rounded-full bg-gradient-button px-5 py-3 text-sm font-semibold text-primary-foreground shadow-button transition-transform focus-visible:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Skip to content
      </a>
      <SmoothScroll />
      <SiteBackground scene={await getBackground()} />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="relative isolate outline-none">
        {children}
      </main>
      <SiteFooter />
      <FloatingActions />
      <div id="page-end" hidden />
    </>
  );
}
