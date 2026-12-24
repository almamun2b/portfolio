import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import Image from "next/image";
import type { ComponentProps } from "react";
import { isOwnImage } from "@/lib/media/own-image";
import { Spinner } from "./spinner";

const avatarVariants = cva(
  "inline-grid shrink-0 grid-cols-1 grid-rows-1 place-items-center rounded-full border border-border-strong bg-gradient-tile font-display font-semibold text-primary-strong select-none",
  {
    variants: {
      size: {
        xs: "size-6 text-[0.6rem]",
        sm: "size-8 text-xs",
        md: "size-10 text-sm",
        lg: "size-14 text-lg",
        xl: "size-20 text-2xl",
      },
    },
    defaultVariants: { size: "md" },
  },
);

/** Up to two initials from a name, falling back to the email's first letter. */
export function initials(
  name: string | null | undefined,
  email: string,
): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? `${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`
      : (words[0]?.slice(0, 2) ?? email.slice(0, 1));
  return letters.toUpperCase();
}

/** Decorative by default: the person's name is always shown next to it. */
export function Avatar({
  name,
  email,
  size,
  src,
  loading = false,
  className,
  ...props
}: Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof avatarVariants> & {
    name?: string | null;
    email: string;
    /** Picture; the initials show when there is none. */
    src?: string | null;
    /** The picture is being changed: it dims, with a spinner in its middle. */
    loading?: boolean;
  }) {
  // One grid cell for both, so the spinner takes no room of its own.
  const cell = cn(
    "col-start-1 row-start-1 transition-opacity",
    loading && "opacity-40",
  );
  return (
    <span
      aria-hidden="true"
      className={cn(avatarVariants({ size }), className)}
      {...props}
    >
      {src && isOwnImage(src) ? (
        <Image
          src={src}
          alt=""
          width={80}
          height={80}
          className={cn("size-full rounded-full object-cover", cell)}
        />
      ) : src ? (
        // A plain <img>: a preview of a chosen file, or any https address,
        // which next/image would have to allow one by one.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className={cn("size-full rounded-full object-cover", cell)}
        />
      ) : (
        <span className={cell}>{initials(name, email)}</span>
      )}
      {loading ? (
        <Spinner
          size="md"
          className="col-start-1 row-start-1 text-foreground"
        />
      ) : null}
    </span>
  );
}

/** Overlapping avatars; anyone past `max` becomes a "+N". `label` names the group. */
export function AvatarGroup({
  people,
  max = 4,
  size = "md",
  label,
}: {
  people: { name?: string | null; email: string; src?: string | null }[];
  max?: number;
  size?: VariantProps<typeof avatarVariants>["size"];
  label: string;
}) {
  const rest = people.length - max;
  return (
    <span role="img" aria-label={label} className="inline-flex -space-x-2.5">
      {people.slice(0, max).map((person) => (
        <Avatar
          key={person.email}
          {...person}
          size={size}
          className="bg-card-solid ring-2 ring-background"
        />
      ))}
      {rest > 0 ? (
        <span
          className={cn(
            avatarVariants({ size }),
            "bg-card-solid font-sans text-xs text-muted-foreground ring-2 ring-background",
          )}
        >
          +{rest}
        </span>
      ) : null}
    </span>
  );
}
