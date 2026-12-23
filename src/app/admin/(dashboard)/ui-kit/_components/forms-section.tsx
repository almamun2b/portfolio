import { ChoiceFields } from "./choice-fields";
import { SelectFields } from "./select-fields";
import { TextFields } from "./text-fields";
import { CodeFields } from "./code-fields";
import { ValueFields } from "./value-fields";

export function FormsSection() {
  return (
    <>
      <TextFields />
      <SelectFields />
      <ChoiceFields />
      <CodeFields />
      <ValueFields />
    </>
  );
}
