import { cn } from "cn";
import { SocialIcon } from "@/components/icons/social-icon";
import type { PostSummaryDTO } from "@/lib/dto";
import { POST_LANGUAGE, postHref } from "@/lib/post-language";
import { absoluteUrl } from "@/lib/site";
import { CopyLinkButton } from "./copy-link-button";

const chip =
  "inline-grid size-9 cursor-pointer place-items-center rounded-xl border border-border-strong bg-card text-muted-foreground transition-colors duration-200 hover:border-primary hover:bg-muted hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Plain links to each network's own share page: no script, no tracking. */
function places(url: string, title: string) {
  const query = (values: Record<string, string>) =>
    new URLSearchParams(values).toString();
  return [
    {
      id: "linkedin",
      name: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?${query({ url })}`,
    },
    {
      id: "x",
      name: "X",
      href: `https://x.com/intent/post?${query({ url, text: title })}`,
    },
    {
      id: "facebook",
      name: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?${query({ u: url })}`,
    },
    {
      id: "whatsapp",
      name: "WhatsApp",
      href: `https://wa.me/?${query({ text: `${title} ${url}` })}`,
    },
  ] as const;
}

export function PostShare({
  post,
  inline = false,
}: {
  post: PostSummaryDTO;
  /** Label and buttons on one line, for the narrow side column. */
  inline?: boolean;
}) {
  const text = POST_LANGUAGE[post.language];
  const url = absoluteUrl(postHref(post));
  return (
    <div role="group" aria-label={text.share}>
      <p className="mb-2.5 text-sm font-semibold">{text.share}</p>
      <div className={cn("flex flex-wrap", inline ? "gap-1.5" : "gap-2")}>
        {places(url, post.title).map(({ id, name, href }) => (
          <a
            key={id}
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={text.shareOn(name)}
            title={text.shareOn(name)}
            className={chip}
          >
            <SocialIcon id={id} />
          </a>
        ))}
        <CopyLinkButton
          url={url}
          label={text.copyLink}
          done={text.copied}
          failed={text.copyFailed}
          className={chip}
        />
      </div>
    </div>
  );
}
