"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { ProjectCategoryForm } from "./project-category-form";

export function AddProjectCategoryButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        <Plus aria-hidden="true" /> Add project category
      </Button>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title="Add project category"
        description="Projects can use it as soon as it exists."
      >
        {open ? (
          <ProjectCategoryForm
            onDone={() => {
              setOpen(false);
              router.refresh();
            }}
            onCancel={() => {
              setOpen(false);
            }}
          />
        ) : null}
      </Drawer>
    </>
  );
}
