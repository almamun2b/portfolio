import { describe, expect, it } from "vitest";
import {
  assistantEnabledSchema,
  updateAssistantSchema,
} from "@/lib/schemas/settings";

describe("assistant visibility setting", () => {
  it("defaults to hidden when no value has been stored", () => {
    expect(assistantEnabledSchema.parse(undefined)).toBe(false);
  });

  it.each([true, false])("preserves the saved state %s", (enabled) => {
    expect(assistantEnabledSchema.parse(enabled)).toBe(enabled);
  });

  it("parses the admin checkbox and treats an unchecked box as disabled", () => {
    expect(
      updateAssistantSchema.parse({ assistantEnabled: "on" }).assistantEnabled,
    ).toBe(true);
    expect(updateAssistantSchema.parse({}).assistantEnabled).toBe(false);
  });
});
