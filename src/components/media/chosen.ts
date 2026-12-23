import type { MediaDTO } from "@/lib/dto";

export const ALT_HINT =
  "Say what the picture shows. Screen readers read it aloud and search engines use it. Leave it empty only for pure decoration.";

/** What was picked. A picture from a web address isn't in the library, so its `id` is empty. */
export type ChosenMedia = Pick<
  MediaDTO,
  "id" | "name" | "alt" | "url" | "width" | "height"
>;
