"use client";

import { useState } from "react";
import { Field, fieldIds } from "@/components/ui/field";
import { NativeOtp } from "@/components/ui/native";
import { OtpInput } from "@/components/ui/otp-input";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

export function CodeFields() {
  const [done, setDone] = useState("");
  const error = "That code has expired. Ask for a new one.";
  return (
    <KitGroup
      title="One-time code"
      description="Paste a code into any box and every box is filled. The length decides how many boxes there are."
    >
      <KitGrid>
        <Example
          title="Code"
          kind="custom"
          note="Phones offer the code from the message above the keyboard."
        >
          <Field
            id="kit-otp-4"
            label="Four digits"
            hint={done ? `Complete: ${done}` : "Fills up, then tells the form."}
          >
            <OtpInput
              label="Four digits"
              length={4}
              onComplete={setDone}
              {...fieldIds("kit-otp-4", { hint: "yes" })}
            />
          </Field>
          <Field id="kit-otp-6" label="Six digits, in two groups">
            <OtpInput
              id="kit-otp-6"
              label="Six digits, in two groups"
              length={6}
              groupSize={3}
            />
          </Field>
          <Field id="kit-otp-letters" label="Eight letters and digits">
            <OtpInput
              id="kit-otp-letters"
              label="Eight letters and digits"
              length={8}
              letters
            />
          </Field>
        </Example>
        <Example title="Code" kind="native" note="One field, no JavaScript.">
          <Field id="kit-otp-native" label="Six digits">
            <NativeOtp id="kit-otp-native" length={6} placeholder="000000" />
          </Field>
          <Field id="kit-otp-native-letters" label="Letters and digits">
            <NativeOtp
              id="kit-otp-native-letters"
              length={8}
              letters
              placeholder="AB12CD34"
            />
          </Field>
        </Example>
        <Example title="Code, sizes" kind="custom" defaults="size md">
          {CONTROL_SIZES.map((size) => (
            <OtpInput
              key={size}
              size={size}
              length={4}
              label={`Code, ${size}`}
              defaultValue="1234"
            />
          ))}
        </Example>
        <Example title="Code, states" kind="custom">
          <Field id="kit-otp-error" label="With an error" error={error}>
            <OtpInput
              label="With an error"
              defaultValue="482913"
              {...fieldIds("kit-otp-error", { error })}
            />
          </Field>
          <Field id="kit-otp-disabled" label="Disabled">
            <OtpInput
              id="kit-otp-disabled"
              label="Disabled"
              defaultValue="12"
              disabled
            />
          </Field>
        </Example>
      </KitGrid>
    </KitGroup>
  );
}
