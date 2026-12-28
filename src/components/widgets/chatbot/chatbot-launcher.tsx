"use client";

import { Bot } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Sheet } from "@/components/ui/dialog";
import { WidgetTip } from "../whatsapp-button";
import type { ChatContact } from "./contact-line";

// Most visitors never open it, so its code arrives with the first click.
const ChatPanel = dynamic(
  () => import("./chat-panel").then((module) => module.ChatPanel),
  {
    loading: () => (
      <p role="status" className="text-sm text-muted-foreground">
        Opening the assistant…
      </p>
    ),
  },
);

/** Floating button that opens the portfolio assistant. */
export function ChatbotLauncher({ contact }: { contact: ChatContact }) {
  const [open, setOpen] = useState(false);
  // It stays after closing: an answer that is still being written goes on.
  const [opened, setOpened] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setOpened(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Ask my portfolio assistant"
        className="group relative grid size-14 cursor-pointer place-items-center rounded-full bg-gradient-button text-primary-foreground shadow-button transition-[scale,box-shadow] duration-300 ease-spring hover:scale-110 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:scale-100"
      >
        <Bot aria-hidden="true" className="size-6" />
        <WidgetTip>Ask my assistant</WidgetTip>
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Ask about my work"
        description="AI portfolio assistant"
        panelClassName="bg-popover/95 backdrop-blur-xl"
      >
        {opened ? (
          <ChatPanel
            contact={contact}
            onNavigate={() => {
              setOpen(false);
            }}
          />
        ) : null}
      </Sheet>
    </>
  );
}
