import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/field";
import { InputGroup, NumberInput } from "@/components/ui/input-group";
import { NativeColor, NativeOtp } from "@/components/ui/native";
import { OtpInput } from "@/components/ui/otp-input";
import { PasswordInput } from "@/components/ui/password-input";
import { SelectMenu } from "@/components/ui/select-menu";
import { Select } from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
import { TimePicker } from "@/components/ui/time-picker";

// Like shadcn/ui, a component used with no `size` or `variant` must look right
// on its own, and fields and buttons side by side must be equally tall (44px).

const html = (component: unknown, props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(
      component as FunctionComponent<Record<string, unknown>>,
      props,
    ),
  );
const label = "Example";
const options = [{ value: "a", label: "A" }];

describe("component defaults", () => {
  it.each<[string, unknown, Record<string, unknown>]>([
    ["Button", Button, {}],
    ["Input", Input, {}],
    ["PasswordInput", PasswordInput, {}],
    ["InputGroup", InputGroup, {}],
    ["NumberInput", NumberInput, { label }],
    ["Select", Select, {}],
    ["SelectMenu", SelectMenu, { label, options }],
    ["Combobox", Combobox, { label, options }],
    ["DatePicker", DatePicker, { label }],
    ["TimePicker", TimePicker, { label }],
    ["TagInput", TagInput, { label }],
    ["ColorPicker", ColorPicker, { label }],
    ["NativeColor", NativeColor, {}],
    ["OtpInput", OtpInput, { label }],
    ["NativeOtp", NativeOtp, {}],
  ])("%s is 44px tall when no size is given", (_name, component, props) => {
    expect(html(component, props)).toMatch(/\b(?:min-)?h-11\b/);
  });

  // One place for the text size too, so neighbours never differ by a hair.
  it.each<[string, unknown, Record<string, unknown>]>([
    ["Button", Button, {}],
    ["Input", Input, {}],
    ["Select", Select, {}],
    ["InputGroup", InputGroup, {}],
    ["DatePicker", DatePicker, { label }],
  ])("%s shares the default text size", (_name, component, props) => {
    expect(html(component, props)).toContain("text-[0.95rem]");
  });

  it("draws one box per character of a code", () => {
    for (const length of [4, 6])
      expect(
        html(OtpInput, { label, length }).match(/data-box=/g),
      ).toHaveLength(length);
  });

  it("gives buttons and badges a look of their own", () => {
    expect(html(Button)).toContain("bg-gradient-button");
    expect(html(IconButton, { label })).toContain("size-11");
    expect(html(Badge)).toBe(html(Badge, { variant: "default", size: "sm" }));
  });
});
