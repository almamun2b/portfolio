"use client";

import { ArrowLeft, CircleCheck } from "lucide-react";
import { useState } from "react";
import { ContactForm } from "@/components/contact/contact-form";
import { Button } from "@/components/ui/button";
import type { ContactDraft } from "@/lib/assistant/chat";

/** The site's contact form in the chat window. The assistant only fills it in: the visitor reads it, changes it and sends it. */
export function ContactView({
  draft,
  onBack,
  onNavigate,
}: {
  draft: ContactDraft;
  onBack: () => void;
  onNavigate: () => void;
}) {
  const [sent, setSent] = useState(false);
  return (
    <div className="flex flex-col gap-5" data-lenis-prevent>
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 self-start"
        onClick={onBack}
      >
        <ArrowLeft aria-hidden="true" /> Back to the chat
      </Button>
      {sent ? (
        <p role="status" className="flex items-start gap-3 text-sm">
          <CircleCheck
            aria-hidden="true"
            className="size-5 shrink-0 text-success"
          />
          Message sent. Thanks for writing: I read every message and reply by
          email.
        </p>
      ) : (
        <ContactForm
          autoFocus
          draft={draft}
          onNavigate={onNavigate}
          onSent={() => {
            setSent(true);
          }}
        />
      )}
    </div>
  );
}
