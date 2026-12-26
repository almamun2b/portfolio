"use client";

import { Camera, Images, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useMediaPicker } from "@/components/media/media-picker";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast-store";
import { ROLE_LABELS, type Role } from "@/lib/auth/permissions";
import { setProfileImageAction } from "@/server/modules/account/account.actions";

/** Who you are signed in as, and your profile picture. */
export function ProfileCard({
  name,
  email,
  imageUrl,
  role,
}: {
  name: string | null;
  email: string;
  imageUrl: string | null;
  role: Role;
}) {
  const router = useRouter();
  const [saving, startTransition] = useTransition();
  const { pick, picker } = useMediaPicker();

  const save = (mediaId: string | null) => {
    startTransition(async () => {
      const result = await setProfileImageAction(null, { mediaId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        mediaId ? "Profile picture saved." : "Profile picture removed.",
      );
      // Part of the wait: the spinner stays until the new picture is there.
      startTransition(() => {
        router.refresh();
      });
    });
  };
  const choose = async () => {
    const media = await pick("IMAGE");
    if (media) save(media.id);
  };

  return (
    <Card>
      <CardContent
        aria-busy={saving}
        className="flex flex-col gap-5 pt-6 sm:flex-row sm:items-center sm:pt-7"
      >
        <div className="flex min-w-0 flex-1 items-center gap-5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void choose()}
            className="group relative flex shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring disabled:cursor-progress"
          >
            <Avatar
              name={name}
              email={email}
              src={imageUrl}
              size="xl"
              loading={saving}
            />
            <span className="sr-only">Change profile picture</span>
            <span className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full border border-border-strong bg-card-solid text-primary-strong transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <Camera aria-hidden="true" className="size-4" />
            </span>
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="truncate text-xl font-semibold">
                {name ?? "Unnamed"}
              </h2>
              <Badge>{ROLE_LABELS[role]}</Badge>
            </div>
            <p className="truncate text-sm text-muted-foreground">{email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => void choose()}
          >
            <Images aria-hidden="true" />
            {imageUrl ? "Change picture" : "Add a picture"}
          </Button>
          {imageUrl ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => {
                save(null);
              }}
            >
              <X aria-hidden="true" /> Remove
            </Button>
          ) : null}
        </div>
        {picker}
      </CardContent>
    </Card>
  );
}
