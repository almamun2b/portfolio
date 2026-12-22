"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectMenu } from "@/components/ui/select-menu";
import { toast, type ToastPosition } from "@/components/ui/toast-store";
import { Example, KitGrid } from "./kit";

const POSITIONS = (
  [
    "top-left",
    "top-center",
    "top-right",
    "bottom-left",
    "bottom-center",
    "bottom-right",
  ] as const satisfies ToastPosition[]
).map((value) => ({ value, label: value.replace("-", " ") }));

const wait = (fail: boolean) =>
  new Promise<void>((resolve, reject) => {
    setTimeout(() => {
      if (fail) reject(new Error("Example failure"));
      else resolve();
    }, 1500);
  });
const TEXT = {
  loading: "Saving…",
  success: "Saved.",
  error: "Couldn't save. Try again.",
};

export function ToastDemos() {
  // The place is shared by the whole admin, so it goes back when you leave.
  useEffect(
    () => () => {
      toast.setPosition("bottom-right");
    },
    [],
  );
  return (
    <KitGrid>
      <Example title="Kinds" row>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.success("Project saved.");
          }}
        >
          Success
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.info("A new version is ready.", {
              description: "Reload the page to use it.",
            });
          }}
        >
          Info
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.warning("Storage is almost full.");
          }}
        >
          Warning
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.error("Couldn't save. Try again.");
          }}
        >
          Error
        </Button>
      </Example>
      <Example title="With progress or an action" row>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.promise(wait(false), TEXT);
          }}
        >
          Loading, then saved
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.promise(wait(true), TEXT);
          }}
        >
          Loading, then failed
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toast.success("Message archived.", {
              action: {
                label: "Undo",
                onClick: () => {
                  toast.info("Put back.");
                },
              },
            });
          }}
        >
          With undo
        </Button>
      </Example>
      <Example
        title="Position"
        note="Then press one of the buttons above."
        wide
      >
        <Field id="kit-toast-position" label="Where toasts appear">
          <SelectMenu
            id="kit-toast-position"
            label="Where toasts appear"
            options={POSITIONS}
            defaultValue="bottom-right"
            onValueChange={(value) => {
              toast.setPosition(value as ToastPosition);
            }}
          />
        </Field>
      </Example>
    </KitGrid>
  );
}
