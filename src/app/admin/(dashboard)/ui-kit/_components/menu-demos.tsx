"use client";

import { Archive, Copy, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dropdown,
  DropdownItem,
  DropdownSeparator,
} from "@/components/ui/dropdown";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, Input } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Example, KitGrid, KitGroup } from "./kit";

export function MenuDemos() {
  const [last, setLast] = useState("Nothing yet");
  const pick = (name: string) => () => {
    setLast(name);
  };
  return (
    <KitGroup
      title="Menus and popovers"
      description="They flip and shift to stay inside the window."
    >
      <KitGrid>
        <Example title="Menus" note={`Last choice: ${last}`} row>
          <DropdownMenu align="start">
            <DropdownMenuTrigger>
              <Button variant="outline" size="sm">
                Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label="Actions">
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Project
              </DropdownMenuLabel>
              <DropdownMenuItem
                icon={<Pencil aria-hidden="true" />}
                onClick={pick("Edit")}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                icon={<Copy aria-hidden="true" />}
                onClick={pick("Duplicate")}
              >
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem icon={<Archive aria-hidden="true" />} disabled>
                Archive
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dropdown
            label="Row actions"
            align="start"
            trigger={<Ellipsis aria-hidden="true" className="size-5" />}
          >
            <DropdownItem
              icon={<Pencil aria-hidden="true" />}
              onSelect={pick("Edit")}
            >
              Edit
            </DropdownItem>
            <DropdownSeparator />
            <DropdownItem
              icon={<Trash2 aria-hidden="true" />}
              onSelect={pick("Delete")}
            >
              Delete
            </DropdownItem>
          </Dropdown>
        </Example>
        <Example title="Popovers" row>
          {(["bottom", "top"] as const).map((side) => (
            <Popover key={side} side={side} align="start">
              <PopoverTrigger>
                <Button variant="outline" size="sm">
                  Opens {side}
                </Button>
              </PopoverTrigger>
              <PopoverContent aria-label="Rename" className="w-64 p-4">
                <Field id={`kit-popover-${side}`} label="New name">
                  <Input
                    size="sm"
                    id={`kit-popover-${side}`}
                    data-autofocus=""
                  />
                </Field>
              </PopoverContent>
            </Popover>
          ))}
        </Example>
      </KitGrid>
    </KitGroup>
  );
}
