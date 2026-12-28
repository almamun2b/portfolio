import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import { env } from "@/env";
import { AppError } from "./errors/app-error";

// Secrets the owner types into the admin (the API keys of the assistant) are
// sealed before they reach the database: a copy or a backup of it is worth
// nothing without the AUTH_SECRET of the site. AES-256-GCM also notices when
// something was changed.

const VERSION = "v1";

function keyFrom(secret: string): Uint8Array {
  return new Uint8Array(
    hkdfSync("sha256", secret, "", "portfolio sealed settings", 32),
  );
}

/** `name` says what the secret is for: one sealed for "a" can't be opened as "b". */
export function seal(text: string, name: string): string {
  if (!env.AUTH_SECRET)
    throw AppError.unavailable("Set AUTH_SECRET first: it protects the keys.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(env.AUTH_SECRET), iv);
  cipher.setAAD(Buffer.from(name));
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data]
    .map((part) =>
      typeof part === "string" ? part : part.toString("base64url"),
    )
    .join(".");
}

/** Null when it can't be opened: another AUTH_SECRET, or damaged. */
export function unseal(sealed: string, name: string): string | null {
  const [version, iv, tag, data] = sealed.split(".");
  if (!env.AUTH_SECRET || version !== VERSION || !iv || !tag || !data)
    return null;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      keyFrom(env.AUTH_SECRET),
      Buffer.from(iv, "base64url"),
      { authTagLength: 16 },
    );
    decipher.setAAD(Buffer.from(name));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
