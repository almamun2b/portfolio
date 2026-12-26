import { Globe, Images, Upload } from "lucide-react";

import { type MediaName, mediaTitles } from "./media-commands";
import type { ToolContext, ToolItem } from "./toolbar-items";

const CHOICES = [
  { from: "device", label: "Upload from device", icon: Upload },
  { from: "library", label: "Choose from media library", icon: Images },
  { from: "url", label: "Insert from URL", icon: Globe },
] as const;

/** Image, Video or Audio: a press opens the device's files, ▾ has every way to add one. */
export function mediaTool(
  { editor, commands }: ToolContext,
  name: MediaName,
): ToolItem[] {
  const titles = mediaTitles(name);
  const list = CHOICES.flatMap(({ from, label, icon }) => {
    const command = commands.find((c) => c.title === titles[from]);
    if (!command) return [];
    const run = () => {
      command.run(editor);
    };
    return [
      {
        id: `${name}-${from}`,
        label,
        icon,
        run,
        disabled: command.disabled ?? false,
      },
    ];
  });
  const icon = commands.find((c) => c.title === titles.device)?.icon;
  const [device] = list;
  if (!icon || !device) return [];
  return [
    {
      id: name,
      group: "insert",
      section: "Insert",
      label: name,
      barLabel: `${name}: upload from device`,
      icon,
      run: device.run,
      ...(device.disabled
        ? { disabled: true, reason: "Files can't be uploaded here" }
        : {}),
      options: { label: `More ways to add ${WITH_ARTICLE[name]}`, list },
    },
  ];
}

const WITH_ARTICLE: Record<MediaName, string> = {
  Image: "an image",
  Video: "a video",
  Audio: "audio",
};
