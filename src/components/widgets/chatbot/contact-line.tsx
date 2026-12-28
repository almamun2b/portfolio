import type { ReactNode } from "react";

export interface ChatContact {
  email: string;
  whatsappHref: string;
}

const LINK =
  "rounded-sm font-medium text-primary-strong underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** How to reach a person when the assistant can't help. */
export function ContactLine({
  contact,
  children,
}: {
  contact: ChatContact;
  children: ReactNode;
}) {
  return (
    <p>
      {children} Email{" "}
      <a href={`mailto:${contact.email}`} className={LINK}>
        {contact.email}
      </a>{" "}
      or write on{" "}
      <a
        href={contact.whatsappHref}
        target="_blank"
        rel="noreferrer"
        className={LINK}
      >
        WhatsApp
      </a>
      .
    </p>
  );
}
