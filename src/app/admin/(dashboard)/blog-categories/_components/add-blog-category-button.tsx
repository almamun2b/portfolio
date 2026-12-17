"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { BlogCategoryForm } from "./blog-category-form";

export function AddBlogCategoryButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        <Plus aria-hidden="true" /> Add blog category
      </Button>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title="Add blog category"
        description="Blog posts can use it as soon as it exists."
      >
        {open ? (
          <BlogCategoryForm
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
