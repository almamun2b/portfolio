"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Lightbox } from "@/components/ui/lightbox";
import { Example } from "./kit";

const IMAGES = ["desktop-1", "desktop-2"].map((name) => ({
  src: `/projects/library-management-system/${name}.jpg`,
  width: 1440,
  height: 900,
  alt: "Library management system screenshot",
}));

export function Panels() {
  const [panel, setPanel] = useState<"left" | "right" | "drawer" | null>(null);
  const close = () => {
    setPanel(null);
  };
  return (
    <Example title="Side panels" row>
      {(["left", "right", "drawer"] as const).map((option) => (
        <Button
          key={option}
          size="sm"
          variant="outline"
          onClick={() => {
            setPanel(option);
          }}
        >
          {option === "drawer" ? "Wide drawer" : `Sheet, ${option}`}
        </Button>
      ))}
      <Sheet
        side={panel === "left" ? "left" : "right"}
        open={panel === "left" || panel === "right"}
        onOpenChange={close}
        title="Filters"
      >
        <p className="text-sm text-muted-foreground">
          For menus and filters on small screens.
        </p>
      </Sheet>
      <Drawer open={panel === "drawer"} onOpenChange={close} title="Edit item">
        <p className="text-sm text-muted-foreground">
          For longer forms that keep the list in view.
        </p>
      </Drawer>
    </Example>
  );
}

export function Pictures() {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  return (
    <Example title="Lightbox" note="Arrow keys move between pictures." row>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open two pictures
      </Button>
      <Lightbox
        images={IMAGES}
        index={index}
        onIndexChange={setIndex}
        open={open}
        onOpenChange={setOpen}
        title="Screenshots"
      />
    </Example>
  );
}
