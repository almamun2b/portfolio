"use client";

/**
 * A script that runs while the browser reads the page, before anything is
 * drawn. It runs from the server's HTML only. When React draws the page in the
 * browser itself (after an error, say) a script tag would do nothing and warn
 * about it, so there it is plain text.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
