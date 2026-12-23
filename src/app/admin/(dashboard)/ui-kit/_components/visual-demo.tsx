"use client";

import {
  Camera,
  Code,
  Gamepad2,
  Globe,
  Music,
  PenTool,
  Rocket,
  ShoppingCart,
} from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/ui/field";
import { IconPicker } from "@/components/ui/icon-picker";
import { VisualGrid } from "@/components/ui/visual-grid";
import { VisualSelect } from "@/components/ui/visual-select";
import { Example } from "./kit";

const ICONS = [
  { value: "globe", label: "Website", icon: Globe },
  { value: "code", label: "Code", icon: Code },
  { value: "cart", label: "Shop", icon: ShoppingCart },
  { value: "game", label: "Game", icon: Gamepad2 },
  { value: "music", label: "Music", icon: Music },
  { value: "camera", label: "Photo", icon: Camera },
  { value: "pen", label: "Design", icon: PenTool },
  { value: "rocket", label: "Launch", icon: Rocket },
].map(({ icon: Icon, ...option }) => ({
  ...option,
  preview: <Icon aria-hidden="true" className="size-6" />,
}));

export function VisualDemo() {
  const [value, setValue] = useState("code");
  return (
    <>
      <Example title="Choose from pictures" kind="custom">
        <VisualGrid
          label="Icon"
          options={ICONS}
          value={value}
          onValueChange={setValue}
          columns={4}
        />
      </Example>
      <Example
        title="Icon selector"
        kind="custom"
        note="Every icon of the library. Search by name or by meaning, for example “delete”."
        defaults="size md"
      >
        <Field id="kit-icon" label="Icon">
          <IconPicker id="kit-icon" label="Icon" defaultValue="shopping-cart" />
        </Field>
        <Field id="kit-icon-empty" label="Nothing chosen yet">
          <IconPicker id="kit-icon-empty" label="Icon" />
        </Field>
      </Example>
      <Example title="A few pictures, in a menu" kind="custom">
        <Field id="kit-visual" label="Icon">
          <VisualSelect
            id="kit-visual"
            label="Icon"
            options={ICONS}
            emptyLabel="No icon"
          />
        </Field>
      </Example>
    </>
  );
}
