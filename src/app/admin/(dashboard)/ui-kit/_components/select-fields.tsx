"use client";

import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { SelectMenu } from "@/components/ui/select-menu";
import { LANGUAGES, searchCities, SKILLS, STATUSES } from "./demo-options";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

const NATIVE = STATUSES.map((status) => (
  <option key={status.value} value={status.value}>
    {status.label}
  </option>
));

function Menus() {
  return (
    <>
      <Example title="Select, one choice" kind="custom">
        <Field id="kit-menu" label="Status">
          <SelectMenu
            id="kit-menu"
            label="Status"
            options={STATUSES}
            defaultValue="draft"
          />
        </Field>
        <Field id="kit-menu-clear" label="Can be cleared">
          <SelectMenu
            id="kit-menu-clear"
            label="Skill"
            options={SKILLS}
            clearable
            placeholder="No skill"
          />
        </Field>
        <SelectMenu
          label="Disabled"
          options={STATUSES}
          defaultValue="archived"
          disabled
        />
      </Example>
      <Example
        title="Select, several choices"
        kind="custom"
        note="Grouped, with select all, or with a limit."
      >
        <Field id="kit-multi" label="Skills">
          <SelectMenu
            id="kit-multi"
            label="Skills"
            multiple
            selectAll
            options={SKILLS}
            defaultValue={["react", "node"]}
          />
        </Field>
        <Field id="kit-multi-max" label="At most three">
          <SelectMenu
            id="kit-multi-max"
            label="Skills, at most three"
            multiple
            max={3}
            options={SKILLS}
          />
        </Field>
      </Example>
      <Example title="Select, several choices without groups" kind="custom">
        <Field id="kit-multi-plain" label="Languages">
          <SelectMenu
            id="kit-multi-plain"
            label="Languages"
            multiple
            options={LANGUAGES}
            defaultValue={["bengali", "english"]}
          />
        </Field>
        <Field id="kit-multi-plain-all" label="With select all">
          <SelectMenu
            id="kit-multi-plain-all"
            label="Languages, with select all"
            multiple
            selectAll
            options={LANGUAGES}
          />
        </Field>
      </Example>
    </>
  );
}

function Comboboxes() {
  return (
    <>
      <Example
        title="Search inside the dropdown"
        kind="custom"
        note="Opening it puts the cursor in the search field."
      >
        <Field id="kit-search-one" label="One language">
          <SelectMenu
            id="kit-search-one"
            label="One language"
            options={LANGUAGES}
            searchable
            searchPlaceholder="Search languages"
          />
        </Field>
        <Field id="kit-search-many" label="Several languages">
          <SelectMenu
            id="kit-search-many"
            label="Several languages"
            multiple
            selectAll
            options={LANGUAGES}
            searchable
            searchPlaceholder="Search languages"
          />
        </Field>
      </Example>
      <Example title="Searchable select" kind="custom">
        <Field id="kit-combo" label="One skill">
          <Combobox
            id="kit-combo"
            label="One skill"
            options={SKILLS}
            clearable
          />
        </Field>
        <Field id="kit-combo-multi" label="Several skills">
          <Combobox
            id="kit-combo-multi"
            label="Several skills"
            multiple
            options={SKILLS}
            defaultValue={["next", "postgres"]}
          />
        </Field>
      </Example>
      <Example
        title="Search on the server"
        kind="custom"
        note="Options load as you type; this one waits half a second on purpose."
      >
        <Field id="kit-combo-async" label="City">
          <Combobox
            id="kit-combo-async"
            label="City"
            loadOptions={searchCities}
            placeholder="Type a city"
          />
        </Field>
        <Combobox label="Disabled search" options={SKILLS} disabled />
      </Example>
    </>
  );
}

export function SelectFields() {
  return (
    <KitGroup title="Selects">
      <KitGrid>
        <Example title="Select" kind="native" defaults="size md">
          {CONTROL_SIZES.map((size) => (
            <Select key={size} size={size} aria-label={`Status, ${size}`}>
              {NATIVE}
            </Select>
          ))}
          <Select aria-label="Status, disabled" disabled>
            {NATIVE}
          </Select>
        </Example>
        <Example title="Select, all sizes" kind="custom" defaults="size md">
          {CONTROL_SIZES.map((size) => (
            <SelectMenu
              key={size}
              size={size}
              label={`Status, ${size}`}
              options={STATUSES}
              defaultValue="published"
            />
          ))}
        </Example>
        <Menus />
        <Comboboxes />
      </KitGrid>
    </KitGroup>
  );
}
