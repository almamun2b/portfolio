"use client";

import { CircleCheck, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "@/components/forms/action-form";
import { TextField, TextareaField } from "@/components/forms/form-fields";
import { useFormState } from "@/components/forms/form-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { submitContactAction } from "@/server/modules/messages/messages.actions";

const loadSchema = () =>
  import("@/lib/schemas/messages").then((m) => m.contactMessageSchema);

const BODY_MAX = 4000;

/**
 * The "Send a message" card. The message is stored through a Server Action
 * (zod-validated, rate limited, honeypot-checked) and then the whole card turns
 * into the confirmation, so it can't be missed. The form works without JS too.
 */
export function ContactCard() {
  const [sent, setSent] = useState(false);
  const [again, setAgain] = useState(false);
  if (sent)
    return (
      <Confirmation
        onAgain={() => {
          setAgain(true);
          setSent(false);
        }}
      />
    );
  return (
    <>
      <h2 id="form-title" className="mb-6 font-display text-xl font-semibold">
        Send a message
      </h2>
      <ContactForm
        autoFocus={again}
        onSent={() => {
          setSent(true);
        }}
      />
    </>
  );
}

/** The visitor pressed a button at the bottom of a tall form: bring this to them. */
function arrive(heading: HTMLHeadingElement | null) {
  heading?.scrollIntoView({ block: "center" });
  heading?.focus({ preventScroll: true });
}

function Confirmation({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-12 text-center">
      <span
        aria-hidden="true"
        className="grid size-16 place-items-center rounded-full bg-success/15 text-success motion-safe:animate-in motion-safe:zoom-in-75"
      >
        <CircleCheck className="size-8" />
      </span>
      <h2
        id="form-title"
        ref={arrive}
        tabIndex={-1}
        className="font-display text-2xl font-semibold outline-none"
      >
        Message sent
      </h2>
      <p role="status" className="max-w-sm text-muted-foreground">
        Thanks for writing. I read every message and reply by email.
      </p>
      <Button variant="outline" className="mt-2" onClick={onAgain}>
        Send another message
      </Button>
    </div>
  );
}

/**
 * People never see this field; bots usually fill it. When something did fill it
 * the server says so, and a new key empties it so the next try goes through.
 */
function Honeypot() {
  const refused = Boolean(useFormState().errors.leave_empty);
  return (
    <div
      aria-hidden="true"
      className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
    >
      <label>
        Leave this field empty
        <input
          key={refused ? "refused" : "first"}
          type="text"
          name="leave_empty"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
        />
      </label>
    </div>
  );
}

/** On the contact page, and in the chat, which fills in the start of a message. */
export function ContactForm({
  autoFocus,
  onSent,
  draft,
  onNavigate,
}: {
  autoFocus: boolean;
  onSent: () => void;
  draft?: { subject: string; message: string };
  /** Its link to the privacy policy was followed. */
  onNavigate?: () => void;
}) {
  const [length, setLength] = useState(draft?.message.length ?? 0);
  return (
    <ActionForm
      action={submitContactAction}
      schema={loadSchema}
      onSuccess={onSent}
      className="flex flex-1 flex-col gap-5"
      aria-label="Contact form"
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField
          name="name"
          label="Your name"
          autoComplete="name"
          autoFocus={autoFocus}
          required
        />
        <TextField
          name="email"
          label="Your email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
        />
      </div>
      <TextField
        name="subject"
        label="Subject"
        hint="Optional. A role title or project name helps."
        autoComplete="off"
        defaultValue={draft?.subject}
      />
      <TextareaField
        name="body"
        label="Message"
        defaultValue={draft?.message}
        required
        rows={6}
        maxLength={BODY_MAX}
        hint={`${String(length)} / ${String(BODY_MAX)} characters`}
        onInput={(event) => {
          setLength(event.currentTarget.value.length);
        }}
        placeholder="What are you building, and where could I help?"
      />
      <Honeypot />
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-sm text-sm text-muted-foreground">
          Your message is stored on this site for me to read, and I reply by
          email. See the{" "}
          <Link
            href="/privacy-policy"
            onClick={onNavigate}
            className="rounded-sm font-medium text-primary-strong underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            privacy policy
          </Link>
          .
        </p>
        <SubmitButton
          size="lg"
          className="w-full sm:w-auto"
          pendingLabel="Sending"
        >
          <Send aria-hidden="true" /> Send message
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
