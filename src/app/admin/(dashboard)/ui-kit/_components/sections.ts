import {
  CalendarDays,
  Layers,
  ListOrdered,
  LoaderCircle,
  MousePointerClick,
  Table2,
  TextCursorInput,
  Type,
  Upload,
  type LucideIcon,
} from "lucide-react";

/** The kit's pages, in menu order. Each is /admin/ui-kit/<slug>. */
export const KIT_SECTIONS = [
  {
    slug: "buttons",
    label: "Buttons & display",
    description: "Buttons, badges, avatars, cards and tooltips.",
    icon: MousePointerClick,
  },
  {
    slug: "loading",
    label: "Loading",
    description: "Spinners, progress bars and skeletons.",
    icon: LoaderCircle,
  },
  {
    slug: "forms",
    label: "Form controls",
    description: "Every field, native and custom, in every size and state.",
    icon: TextCursorInput,
  },
  {
    slug: "uploads",
    label: "Uploads",
    description: "Drop zones, progress, cancel and retry.",
    icon: Upload,
  },
  {
    slug: "dates",
    label: "Dates & time",
    description: "Calendars and pickers for days, ranges and times.",
    icon: CalendarDays,
  },
  {
    slug: "overlays",
    label: "Overlays & feedback",
    description: "Dialogs, menus, popovers, toasts and alerts.",
    icon: Layers,
  },
  {
    slug: "data",
    label: "Data",
    description:
      "Tables with selection, pagination, tabs, stats and empty states.",
    icon: Table2,
  },
  {
    slug: "content",
    label: "Content tools",
    description: "Sortable lists, accordions, timelines and picture choices.",
    icon: ListOrdered,
  },
  {
    slug: "editor",
    label: "Rich text editor",
    description: "The blog editor, with everything it can do.",
    icon: Type,
  },
] as const satisfies {
  slug: string;
  label: string;
  description: string;
  icon: LucideIcon;
}[];

export type KitSlug = (typeof KIT_SECTIONS)[number]["slug"];

export const CONTROL_SIZES = ["xs", "sm", "md", "lg"] as const;
