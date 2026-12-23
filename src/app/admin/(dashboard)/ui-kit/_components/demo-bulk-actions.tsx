"use client";

import { Archive, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SelectionBar,
  useTableSelection,
} from "@/components/ui/table-selection";
import { toast } from "@/components/ui/toast-store";

/** Shows which rows an action would get. */
export function DemoBulkActions() {
  const { selected, setSelected } = useTableSelection();
  const run = (verb: string) => () => {
    toast.info(`${String(selected.length)} rows would be ${verb}.`);
    setSelected([]);
  };
  return (
    <SelectionBar>
      <Button size="xs" variant="outline" onClick={run("archived")}>
        <Archive aria-hidden="true" /> Archive
      </Button>
      <Button size="xs" variant="danger" onClick={run("deleted")}>
        <Trash2 aria-hidden="true" /> Delete
      </Button>
    </SelectionBar>
  );
}
