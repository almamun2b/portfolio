"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { SelectMenu } from "@/components/ui/select-menu";
import { toast } from "@/components/ui/toast-store";
import { STATUSES } from "./demo-options";
import { Example, KitGrid, KitGroup } from "./kit";
import { Panels, Pictures } from "./panel-demos";

type Size = "sm" | "md" | "lg" | "xl";
type Tone = "default" | "warning" | "danger";

const TONES: Record<Tone, { title: string; text: string; confirm: string }> = {
  default: {
    title: "Publish this post?",
    text: "Visitors can read it right away.",
    confirm: "Publish",
  },
  warning: {
    title: "Unpublish this post?",
    text: "Links to it will stop working until you publish it again.",
    confirm: "Unpublish",
  },
  danger: {
    title: "Delete this project?",
    text: "This can't be undone.",
    confirm: "Delete",
  },
};

function Dialogs() {
  const [size, setSize] = useState<Size>("md");
  const [open, setOpen] = useState(false);
  return (
    <Example
      title="Dialog"
      note="Pickers and menus work inside it, and Escape closes one layer at a time."
      row
    >
      {(["sm", "md", "lg", "xl"] as const).map((option) => (
        <Button
          key={option}
          variant="outline"
          size="sm"
          onClick={() => {
            setSize(option);
            setOpen(true);
          }}
        >
          Size {option}
        </Button>
      ))}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        size={size}
        title="Edit details"
        description="An example form. Nothing is saved."
      >
        <div className="flex flex-col gap-4">
          <Field id="kit-dialog-name" label="Name">
            <Input size="md" id="kit-dialog-name" />
          </Field>
          <Field id="kit-dialog-status" label="Status">
            <SelectMenu
              id="kit-dialog-status"
              label="Status"
              options={STATUSES}
            />
          </Field>
          <Field id="kit-dialog-date" label="Date">
            <DatePicker id="kit-dialog-date" label="Date" />
          </Field>
          <Button
            onClick={() => {
              setOpen(false);
            }}
          >
            Done
          </Button>
        </div>
      </Dialog>
    </Example>
  );
}

function Confirms() {
  const [tone, setTone] = useState<Tone>("default");
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const text = TONES[tone];
  return (
    <Example title="Confirmation" row>
      {(["default", "warning", "danger"] as const).map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === "danger" ? "danger" : "outline"}
          onClick={() => {
            setTone(option);
            setOpen(true);
          }}
        >
          {TONES[option].confirm}
        </Button>
      ))}
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setTyping(true);
        }}
      >
        Type to confirm
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        tone={tone}
        title={text.title}
        description={text.text}
        confirmLabel={text.confirm}
        onConfirm={() => {
          setOpen(false);
          toast.success("Confirmed. Nothing was changed.");
        }}
      />
      <ConfirmDialog
        open={typing}
        onOpenChange={setTyping}
        tone="danger"
        title="Delete the whole library?"
        description="Every file goes, for good."
        confirmLabel="Delete everything"
        confirmPhrase="delete"
        onConfirm={() => {
          setTyping(false);
        }}
      />
    </Example>
  );
}

export function DialogDemos() {
  return (
    <KitGroup
      title="Dialogs"
      description="Built on the browser's own dialog: it keeps focus inside and gives it back when it closes."
    >
      <KitGrid>
        <Dialogs />
        <Confirms />
        <Panels />
        <Pictures />
      </KitGrid>
    </KitGroup>
  );
}
