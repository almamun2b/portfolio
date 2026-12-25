"use client";

import { Smile } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { CharacterPicker, EmojiPicker } from "@/components/ui/symbol-picker";
import { insertText } from "@/lib/insert-text";
import { Example } from "./kit";

export function SymbolDemo() {
  const message = useRef<HTMLTextAreaElement>(null);
  const price = useRef<HTMLInputElement>(null);
  const [mood, setMood] = useState("🚀");
  return (
    <>
      <Example
        title="Emoji picker"
        kind="custom"
        note="Hands over the emoji you choose. Here it goes in at the cursor, or onto a button."
      >
        <Field id="kit-message" label="Message">
          <Textarea
            id="kit-message"
            ref={message}
            rows={2}
            defaultValue="Thank you for reading "
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <EmojiPicker
            label="Add an emoji"
            onPick={(emoji) => {
              if (message.current) insertText(message.current, emoji);
            }}
          />
          <EmojiPicker label="Choose a mood" onPick={setMood}>
            <Button variant="outline" size="sm">
              <Smile aria-hidden="true" />
              Mood: {mood}
            </Button>
          </EmojiPicker>
          <EmojiPicker label="Disabled" onPick={setMood} disabled />
        </div>
      </Example>
      <Example
        title="Special character picker"
        kind="custom"
        note="Currency, maths, arrows, Greek, accents and spaces. Search by name, for example “taka”."
      >
        <Field id="kit-price" label="Price">
          <Input id="kit-price" ref={price} defaultValue="1,200 " />
        </Field>
        <div className="flex">
          <CharacterPicker
            label="Add a special character"
            onPick={(char) => {
              const field = price.current;
              if (field) insertText(field, char);
            }}
          />
        </div>
      </Example>
    </>
  );
}
