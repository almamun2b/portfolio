import { AtSign, Search } from "lucide-react";
import { Field, fieldIds, Input, Textarea } from "@/components/ui/field";
import {
  CountedTextarea,
  InputGroup,
  NumberInput,
} from "@/components/ui/input-group";
import { PasswordInput } from "@/components/ui/password-input";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

const TYPES = [
  ["text", "Text", "Md Abdul Mamun"],
  ["email", "Email", "you@example.com"],
  ["url", "Web address", "https://example.com"],
  ["tel", "Phone", "+880 1700 000000"],
  ["number", "Number", "42"],
  ["search", "Search", "Search…"],
] as const;

function States() {
  const hint = "Shown under the field.";
  const error = "Enter an email address like name@example.com.";
  const warning = "This address is already on two projects.";
  return (
    <Example title="States" note="Hint, warning, error, disabled, read-only.">
      <Field id="kit-hint" label="With a hint" hint={hint}>
        <Input size="md" {...fieldIds("kit-hint", { hint })} />
      </Field>
      <Field id="kit-warning" label="With a warning" warning={warning}>
        <Input
          size="md"
          defaultValue="hello@example.com"
          {...fieldIds("kit-warning", { warning })}
        />
      </Field>
      <Field id="kit-error" label="With an error" error={error} required>
        <Input
          size="md"
          defaultValue="hello@"
          {...fieldIds("kit-error", { error })}
        />
      </Field>
      <Field id="kit-disabled" label="Disabled">
        <Input
          size="md"
          id="kit-disabled"
          defaultValue="Can't change"
          disabled
        />
      </Field>
      <Field id="kit-readonly" label="Read-only">
        <Input
          size="md"
          id="kit-readonly"
          defaultValue="Can be selected and copied"
          readOnly
        />
      </Field>
    </Example>
  );
}

function Extras() {
  return (
    <Example
      title="With extras"
      kind="custom"
      note="Icons, text around the value, a clear button, a counter, steps."
    >
      <InputGroup
        aria-label="Search projects"
        type="search"
        placeholder="Search projects"
        before={<Search aria-hidden="true" />}
        clearable
        defaultValue="dashboard"
      />
      <InputGroup
        aria-label="Site address"
        before="https://"
        after=".com"
        defaultValue="example"
      />
      <InputGroup
        aria-label="Username"
        before={<AtSign aria-hidden="true" />}
        placeholder="username"
        maxLength={20}
        counter
      />
      <InputGroup
        aria-label="Not available"
        before={<Search aria-hidden="true" />}
        defaultValue="Disabled"
        disabled
      />
      <NumberInput
        label="Quantity"
        aria-label="Quantity"
        defaultValue={3}
        min={0}
        max={10}
      />
      <Field id="kit-password" label="Password">
        <PasswordInput id="kit-password" autoComplete="off" />
      </Field>
    </Example>
  );
}

export function TextFields() {
  return (
    <KitGroup
      title="Text"
      description="Four sizes share one scale, so any control lines up with any button of the same size."
    >
      <KitGrid>
        <Example title="Input types" kind="native">
          {TYPES.map(([type, label, placeholder]) => (
            <Field key={type} id={`kit-type-${type}`} label={label}>
              <Input
                size="md"
                id={`kit-type-${type}`}
                type={type}
                placeholder={placeholder}
                autoComplete="off"
              />
            </Field>
          ))}
        </Example>
        <States />
        <Extras />
        <Example title="Sizes">
          {CONTROL_SIZES.map((size) => (
            <Input
              key={size}
              size={size}
              aria-label={`Input, ${size}`}
              placeholder={`Size ${size}`}
            />
          ))}
        </Example>
        <Example title="Text area" kind="native">
          <Textarea
            size="md"
            aria-label="Notes"
            placeholder="Drag the corner to resize"
          />
        </Example>
        <Example title="Text area, growing and counting" kind="custom">
          <CountedTextarea
            size="md"
            autoGrow
            maxLength={160}
            aria-label="Summary"
            defaultValue="This box grows with what you write, up to a limit."
          />
        </Example>
      </KitGrid>
    </KitGroup>
  );
}
