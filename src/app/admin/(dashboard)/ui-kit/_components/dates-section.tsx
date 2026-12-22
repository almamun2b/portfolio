"use client";

import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import {
  DatePicker,
  DateRangePicker,
  DateTimePicker,
} from "@/components/ui/date-picker";
import { Field, Input } from "@/components/ui/field";
import { TimePicker } from "@/components/ui/time-picker";
import { toDay } from "@/lib/date-value";
import { Example, KitGrid, KitGroup } from "./kit";
import { CONTROL_SIZES } from "./sections";

const NATIVE = [
  ["date", "Date"],
  ["time", "Time"],
  ["datetime-local", "Date and time"],
  ["month", "Month"],
  ["week", "Week"],
] as const;

function Pickers() {
  // Limits around today, so the examples never go stale.
  const [today] = useState(() => toDay(new Date()));
  return (
    <>
      <Example title="Date picker" kind="custom">
        <Field id="kit-date" label="Any day">
          <DatePicker id="kit-date" label="Any day" />
        </Field>
        <Field id="kit-date-max" label="Up to today" hint="Later days are off.">
          <DatePicker id="kit-date-max" label="Up to today" max={today} />
        </Field>
        <Field id="kit-date-week" label="Weekdays only">
          <DatePicker
            id="kit-date-week"
            label="Weekdays only"
            disabledDays={{ dayOfWeek: [0, 6] }}
          />
        </Field>
        <DatePicker label="Disabled" defaultValue={today} disabled />
      </Example>
      <Example title="Date range picker" kind="custom">
        <Field id="kit-range" label="Any range">
          <DateRangePicker id="kit-range" label="Any range" />
        </Field>
        <Field id="kit-range-preset" label="With quick ranges, up to today">
          <DateRangePicker
            id="kit-range-preset"
            label="Report period"
            presets
            max={today}
          />
        </Field>
      </Example>
      <Example title="Date and time picker" kind="custom">
        <Field id="kit-datetime" label="12-hour clock">
          <DateTimePicker id="kit-datetime" label="Publish at" />
        </Field>
        <Field id="kit-datetime-24" label="24-hour clock, every 15 minutes">
          <DateTimePicker
            id="kit-datetime-24"
            label="Publish at, 24-hour"
            hour12={false}
            minuteStep={15}
          />
        </Field>
      </Example>
      <Example title="Time picker" kind="custom">
        <TimePicker label="Start, 12-hour" defaultValue="09:30" />
        <TimePicker
          label="Start, 24-hour"
          hour12={false}
          minuteStep={15}
          defaultValue="14:45"
        />
        <TimePicker label="Disabled" defaultValue="12:00" disabled />
      </Example>
    </>
  );
}

function Calendars() {
  const [day, setDay] = useState<Date>();
  const [days, setDays] = useState<Date[]>();
  const [range, setRange] = useState<{
    from: Date | undefined;
    to?: Date | undefined;
  }>();
  return (
    <KitGroup
      title="Calendars"
      description="The grid behind the pickers. Arrow keys move by day and week, Page Up and Page Down by month."
    >
      <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Example title="One day" kind="custom">
          <Calendar mode="single" selected={day} onSelect={setDay} />
        </Example>
        <Example title="Several days" kind="custom">
          <Calendar mode="multiple" selected={days} onSelect={setDays} />
        </Example>
        <Example title="A range, small" kind="custom">
          <Calendar
            mode="range"
            size="sm"
            caption="label"
            selected={range}
            onSelect={setRange}
          />
        </Example>
      </div>
    </KitGroup>
  );
}

export function DatesSection() {
  return (
    <>
      <KitGroup
        title="Pickers"
        description="Both kinds submit the same text, so one can replace the other."
      >
        <KitGrid>
          <Example title="Date and time inputs" kind="native">
            {NATIVE.map(([type, label]) => (
              <Field key={type} id={`kit-${type}`} label={label}>
                <Input id={`kit-${type}`} type={type} />
              </Field>
            ))}
          </Example>
          <Example title="Sizes" kind="custom" defaults="size md">
            {CONTROL_SIZES.map((size) => (
              <DatePicker key={size} size={size} label={`Date, ${size}`} />
            ))}
          </Example>
          <Pickers />
        </KitGrid>
      </KitGroup>
      <Calendars />
    </>
  );
}
