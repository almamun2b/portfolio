import Image from "next/image";
import portrait from "@/assets/portrait-square.jpg";
import { getProfile } from "@/server/modules/content/profile.service";

/**
 * Who wrote it: every post is by the owner of the site. The name and the role
 * are the ones in the admin's Settings.
 */
export async function PostAuthor() {
  const { name, role } = await getProfile();
  return (
    <div className="flex items-center gap-3">
      <Image
        src={portrait}
        alt=""
        sizes="44px"
        decoding="sync"
        className="size-11 rounded-full border border-border-strong object-cover"
      />
      <div lang="en" className="flex flex-col text-sm leading-snug">
        <span className="font-semibold">{name}</span>
        <span className="text-muted-foreground">{role}</span>
      </div>
    </div>
  );
}
