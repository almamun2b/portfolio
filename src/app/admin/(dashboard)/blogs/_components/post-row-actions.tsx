"use client";

import {
  Ellipsis,
  ExternalLink,
  Pencil,
  Star,
  StarOff,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dropdown,
  DropdownItem,
  DropdownLink,
  DropdownSeparator,
} from "@/components/ui/dropdown";
import { toast } from "@/components/ui/toast";
import type { PostGroupDTO, PostSummaryDTO } from "@/lib/dto";
import {
  EDITOR_LANGUAGES,
  POST_LANGUAGE,
  otherLanguage,
  postHref,
} from "@/lib/post-language";
import {
  deletePostAction,
  featurePostAction,
} from "@/server/modules/posts/posts.actions";

/** What the dialog is about to delete: one language of the post, or all of it. */
interface Target {
  copy: PostSummaryDTO;
  everyCopy: boolean;
}

function describe({ copy, everyCopy }: Target, both: boolean) {
  const { name } = POST_LANGUAGE[copy.language];
  if (everyCopy)
    return {
      title: `Delete "${copy.title}"?`,
      description: both
        ? "This removes the post in both languages for good. It can't be undone."
        : "This removes the post for good. It can't be undone.",
      confirmLabel: "Delete post",
    };
  return {
    title: `Delete the ${name} version?`,
    description: `This removes "${copy.title}" for good. The ${POST_LANGUAGE[otherLanguage(copy.language)].name} version stays. It can't be undone.`,
    confirmLabel: `Delete ${name} version`,
  };
}

function useFeature({ main, featured }: PostGroupDTO) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  return () => {
    startTransition(async () => {
      const result = await featurePostAction(null, {
        id: main.id,
        featured: !featured,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        featured
          ? "The newest post is featured now."
          : "This post is featured on the blog.",
      );
      router.refresh();
    });
  };
}

export function PostRowActions({ group }: { group: PostGroupDTO }) {
  const { main, featured, slug } = group;
  const copies = EDITOR_LANGUAGES.flatMap(
    (language) => group.copies[language] ?? [],
  );
  const live = copies.filter((copy) => copy.status === "PUBLISHED");
  const [target, setTarget] = useState<Target>({ copy: main, everyCopy: true });
  const [confirming, setConfirming] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const toggleFeatured = useFeature(group);
  const words = describe(target, copies.length > 1);
  const remove = useConfirmAction({
    run: () =>
      deletePostAction(null, {
        id: target.copy.id,
        everyCopy: target.everyCopy,
      }),
    successMessage: target.everyCopy
      ? "Post deleted."
      : `${POST_LANGUAGE[target.copy.language].name} version deleted.`,
    onDone: () => {
      setConfirming(false);
      router.refresh();
    },
  });
  const ask = (next: Target) => {
    setTarget(next);
    setConfirming(true);
  };

  return (
    <>
      <Dropdown
        label={`Actions for ${main.title}`}
        triggerRef={trigger}
        trigger={<Ellipsis aria-hidden="true" className="size-[1.1rem]" />}
      >
        <DropdownLink
          href={`/admin/blogs/${main.id}`}
          icon={<Pencil aria-hidden="true" />}
        >
          Edit
        </DropdownLink>
        {live.map((copy) => (
          <DropdownLink
            key={copy.id}
            href={postHref(copy)}
            target="_blank"
            icon={<ExternalLink aria-hidden="true" />}
          >
            View {POST_LANGUAGE[copy.language].name}
          </DropdownLink>
        ))}
        <DropdownItem
          icon={
            featured ? (
              <StarOff aria-hidden="true" />
            ) : (
              <Star aria-hidden="true" />
            )
          }
          disabledReason={
            live.length === 0 && !featured
              ? "Publish the post first."
              : undefined
          }
          onSelect={toggleFeatured}
        >
          {featured ? "Stop featuring" : "Feature on blog"}
        </DropdownItem>
        <DropdownSeparator />
        {copies.length > 1
          ? copies.map((copy) => (
              <DropdownItem
                key={copy.id}
                icon={<Trash2 aria-hidden="true" />}
                onSelect={() => {
                  ask({ copy, everyCopy: false });
                }}
              >
                Delete {POST_LANGUAGE[copy.language].name} version
              </DropdownItem>
            ))
          : null}
        <DropdownItem
          icon={<Trash2 aria-hidden="true" />}
          onSelect={() => {
            ask({ copy: main, everyCopy: true });
          }}
          className="text-error [&_svg]:text-error"
        >
          Delete post
        </DropdownItem>
      </Dropdown>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) {
            remove.clearError();
            setConfirming(false);
            trigger.current?.focus();
          }
        }}
        title={words.title}
        description={words.description}
        confirmLabel={words.confirmLabel}
        tone="danger"
        confirmPhrase={slug}
        pending={remove.pending}
        error={remove.error}
        onConfirm={remove.confirm}
      />
    </>
  );
}
