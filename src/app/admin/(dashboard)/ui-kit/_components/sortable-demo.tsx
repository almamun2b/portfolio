"use client";

import { useState } from "react";
import { SortableList } from "@/components/ui/sortable-list";
import { Example } from "./kit";

const STEPS = ["Discover", "Design", "Build", "Test", "Launch"].map((name) => ({
  id: name.toLowerCase(),
  name,
}));

export function SortableDemo() {
  const [steps, setSteps] = useState(STEPS);
  return (
    <>
      <Example
        title="Sortable list"
        kind="custom"
        note="Drag the handle, press Space on it and use the arrow keys, or use the arrow buttons."
      >
        <SortableList
          label="Project steps"
          items={steps}
          onReorder={setSteps}
          getLabel={(step) => step.name}
        >
          {(step) => <span className="font-medium">{step.name}</span>}
        </SortableList>
        <p className="text-xs text-muted-foreground">
          Order: {steps.map((step) => step.name).join(", ")}
        </p>
      </Example>
      <Example title="Disabled" kind="custom">
        <SortableList
          label="Locked steps"
          items={STEPS.slice(0, 2)}
          onReorder={() => null}
          getLabel={(step) => `${step.name}, locked`}
          disabled
        >
          {(step) => <span>{step.name}</span>}
        </SortableList>
      </Example>
    </>
  );
}
