"use client";

import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SceneCanvas } from "@/components/effects/background/scene-canvas";
import { ActionForm } from "@/components/forms/action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card } from "@/components/ui/card";
import { RadioGroup } from "@/components/ui/radio-group";
import {
  BACKGROUND_INFO,
  BACKGROUNDS,
  isBackground,
  type Background,
} from "@/lib/backgrounds";
import { updateBackgroundAction } from "@/server/modules/settings/settings.actions";

const loadSchema = () =>
  import("@/lib/schemas/settings").then((m) => m.updateBackgroundSchema);

/** True once the element has been on screen; never while its tab is closed. */
function useSeen() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { ref, seen };
}

/** The chosen background, moving, behind text like the site's own. */
function Preview({ scene, seen }: { scene: Background; seen: boolean }) {
  return (
    <div className="relative isolate grid h-72 items-center overflow-hidden rounded-2xl border border-border-strong bg-background sm:h-96">
      {seen ? (
        <SceneCanvas
          key={scene}
          scene={scene}
          framed
          className="absolute inset-0 -z-10"
        />
      ) : null}
      <div className="flex max-w-md flex-col gap-3 p-6 sm:p-10">
        <p className="font-display text-2xl font-semibold sm:text-3xl">
          {BACKGROUND_INFO[scene].label}
        </p>
        <p className="text-sm text-muted-foreground sm:text-base">
          {BACKGROUND_INFO[scene].description} Move the pointer over it, and
          check that you can read this text without effort.
        </p>
      </div>
    </div>
  );
}

/** Which moving background the public pages have. */
export function BackgroundForm({ current }: { current: Background }) {
  const router = useRouter();
  const { ref, seen } = useSeen();
  const [scene, setScene] = useState(current);
  return (
    <ActionForm
      action={updateBackgroundAction}
      schema={loadSchema}
      successMessage="Background saved. The public site has it from the next visit on."
      onSuccess={() => {
        router.refresh();
      }}
      className="flex flex-col gap-6"
      aria-label="Background settings"
    >
      <Card className="p-5 sm:p-6">
        <div ref={ref} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Background</h2>
            <p className="text-sm text-muted-foreground">
              The moving picture behind every public page. Nothing changes for
              visitors until you save. It stands still here if animations are
              paused, or reduced on your device.
            </p>
          </div>
          <Preview scene={scene} seen={seen} />
          <RadioGroup
            name="background"
            label="Choose a background"
            variant="card"
            value={scene}
            onValueChange={(value) => {
              if (isBackground(value)) setScene(value);
            }}
            options={BACKGROUNDS.map((id) => ({
              value: id,
              label: `${BACKGROUND_INFO[id].label}${id === current ? " (in use)" : ""}`,
              description: BACKGROUND_INFO[id].description,
              preview: (
                <span className="relative mb-1 block aspect-video overflow-hidden rounded-xl border border-border bg-background">
                  {seen ? (
                    <SceneCanvas
                      scene={id}
                      still
                      framed
                      className="absolute inset-0"
                    />
                  ) : null}
                </span>
              ),
            }))}
          />
        </div>
      </Card>
      <div className="flex justify-end">
        <SubmitButton pendingLabel="Saving">
          <Save aria-hidden="true" /> Save setting
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
