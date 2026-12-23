import { Cloud, HardDrive, Laptop } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeCheckbox, NativeRadio } from "@/components/ui/native";
import { RadioGroup } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

const PLANS = [
  {
    value: "cloud",
    label: "Cloud",
    description: "Hosted for you.",
    icon: <Cloud aria-hidden="true" />,
  },
  {
    value: "server",
    label: "Own server",
    description: "You run it.",
    icon: <HardDrive aria-hidden="true" />,
  },
  {
    value: "local",
    label: "Local",
    description: "On this computer.",
    icon: <Laptop aria-hidden="true" />,
    disabled: true,
  },
];

export function ChoiceFields() {
  return (
    <KitGroup title="Checkboxes, radio buttons and switches">
      <KitGrid>
        <Example title="Checkbox" kind="native">
          <NativeCheckbox defaultChecked>Email me a copy</NativeCheckbox>
          <NativeCheckbox>Keep me signed in</NativeCheckbox>
          <NativeCheckbox disabled>Disabled</NativeCheckbox>
        </Example>
        <Example title="Checkbox" kind="custom" defaults="size md">
          <Checkbox defaultChecked description="Sent as soon as it is saved.">
            Email me a copy
          </Checkbox>
          <Checkbox indeterminate>Some of them (indeterminate)</Checkbox>
          <Checkbox aria-invalid>Must be ticked (invalid)</Checkbox>
          <Checkbox disabled defaultChecked>
            Disabled
          </Checkbox>
          <div className="flex flex-wrap gap-4">
            {CONTROL_SIZES.map((size) => (
              <Checkbox key={size} size={size} defaultChecked>
                {size}
              </Checkbox>
            ))}
          </div>
        </Example>
        <Example title="Radio buttons" kind="native">
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-medium">Reply by</legend>
            <NativeRadio name="kit-native-radio" value="email" defaultChecked>
              Email
            </NativeRadio>
            <NativeRadio name="kit-native-radio" value="phone">
              Phone
            </NativeRadio>
            <NativeRadio name="kit-native-radio" value="post" disabled>
              Post
            </NativeRadio>
          </fieldset>
        </Example>
        <Example
          title="Radio group, list"
          kind="custom"
          defaults="variant list, size md"
        >
          <RadioGroup
            label="Where it runs"
            name="kit-radio-list"
            defaultValue="cloud"
            options={PLANS.map(({ icon: _icon, ...plan }) => plan)}
          />
        </Example>
        <Example title="Radio group, cards" kind="custom" wide>
          <RadioGroup
            label="Where it runs"
            name="kit-radio-card"
            variant="card"
            orientation="horizontal"
            defaultValue="server"
            options={PLANS}
          />
        </Example>
        <Example title="Switch" kind="custom" defaults="size md" wide>
          <Switch defaultChecked description="Visitors can see this project.">
            Published
          </Switch>
          <Switch>Featured on the home page</Switch>
          <Switch disabled>Disabled</Switch>
          <div className="flex flex-wrap gap-5">
            {CONTROL_SIZES.map((size) => (
              <Switch key={size} size={size} defaultChecked>
                {size}
              </Switch>
            ))}
          </div>
        </Example>
      </KitGrid>
    </KitGroup>
  );
}
