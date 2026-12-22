import { cn } from "cn";

/**
 * The editor before it can be used: the same frame, an empty bar, and the text
 * itself. It is part of the page the server sends, so an article is readable
 * at once and stays in place when the editor takes over.
 */
export function StillEditor({
  value,
  invalid,
}: {
  /** The stored, already sanitized HTML. A document object shows as empty. */
  value: unknown;
  invalid?: boolean | undefined;
}) {
  return (
    <div
      aria-busy="true"
      className={cn(
        "rte rounded-2xl border border-input bg-card",
        invalid && "border-error",
      )}
    >
      <div className="h-[45px] rounded-t-[15px] border-b border-border bg-muted/60" />
      <div
        className="rich-text max-h-[70vh] overflow-y-auto"
        dangerouslySetInnerHTML={{
          __html: `<div class="prose min-h-64 px-5 py-3">${typeof value === "string" ? value : ""}</div>`,
        }}
      />
      <div className="h-[29px] border-t border-border" />
    </div>
  );
}
