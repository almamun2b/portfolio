"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { Field } from "@/components/ui/field";
import { NativeColor, NativeRange } from "@/components/ui/native";
import { Slider } from "@/components/ui/slider";
import { TagInput } from "@/components/ui/tag-input";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

// Sample data for the picker, not theme colours.
const SWATCHES = [
  { value: "#1d3557", label: "Navy" },
  { value: "#2a9d8f", label: "Teal" },
  { value: "#e9c46a", label: "Sand" },
  { value: "#e76f51", label: "Coral" },
  { value: "#f1faee", label: "Mist" },
];

const percent = (value: number) => `${String(value)}%`;
const taka = (value: number) => `৳${value.toLocaleString("en")}`;

export function ValueFields() {
  return (
    <>
      <KitGroup title="Colour">
        <KitGrid>
          <Example title="Colour" kind="native" defaults="size md" row>
            {CONTROL_SIZES.map((size) => (
              <NativeColor
                key={size}
                size={size}
                aria-label={`Colour, ${size}`}
                defaultValue="#2a9d8f"
              />
            ))}
            <NativeColor
              aria-label="Colour, disabled"
              defaultValue="#2a9d8f"
              disabled
            />
          </Example>
          <Example
            title="Colour picker"
            kind="custom"
            note="HEX, RGB and HSL, with swatches, and an eyedropper where the browser has one."
          >
            <Field id="kit-color" label="Brand colour">
              <ColorPicker
                id="kit-color"
                label="Brand colour"
                defaultValue="#2a9d8f"
                swatches={SWATCHES}
              />
            </Field>
            <Field id="kit-color-alpha" label="With transparency">
              <ColorPicker
                id="kit-color-alpha"
                label="Overlay colour"
                defaultValue="#1d3557cc"
                alpha
              />
            </Field>
            <ColorPicker label="Disabled" defaultValue="#e76f51" disabled />
          </Example>
        </KitGrid>
      </KitGroup>
      <KitGroup title="Sliders">
        <KitGrid>
          <Example title="Range" kind="native">
            <NativeRange aria-label="Volume" defaultValue={40} />
            <NativeRange aria-label="Disabled" defaultValue={60} disabled />
          </Example>
          <Example title="Slider" kind="custom">
            <Slider label="Volume" defaultValue={[40]} format={percent} />
            <Slider
              label="Budget"
              defaultValue={[20_000, 80_000]}
              min={0}
              max={150_000}
              step={5_000}
              format={taka}
            />
            <Slider label="Disabled" defaultValue={[60]} disabled />
          </Example>
        </KitGrid>
      </KitGroup>
      <KitGroup title="Tags">
        <KitGrid>
          <Example
            title="Tag input"
            kind="custom"
            note="Press Enter or a comma, or paste a whole list at once."
          >
            <TagInput
              label="Technologies"
              defaultValue={["React", "Next.js", "PostgreSQL"]}
            />
          </Example>
          <Example title="With a limit, and disabled" kind="custom">
            <TagInput label="Up to three tags" max={3} />
            <TagInput label="Disabled tags" defaultValue={["Fixed"]} disabled />
          </Example>
        </KitGrid>
      </KitGroup>
    </>
  );
}
