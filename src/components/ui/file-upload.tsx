"use client";

import { cn } from "cn";
import {
  Camera,
  CircleAlert,
  CircleCheck,
  File as FileIcon,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  RotateCw,
  Upload,
  X,
} from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { checkFile, formatBytes } from "@/lib/files";
import { Avatar } from "./avatar";
import { Button, IconButton } from "./button";
import { Spinner } from "./spinner";
import type { UploadItem, UploadProgress } from "./use-upload-queue";

interface Rules {
  /** As on a file input: ".pdf,image/*". Dropped files are checked too. */
  accept?: string;
  /** Bytes. */
  maxSize?: number;
}

/** Splits chosen files into usable ones and reasons why the rest are not. */
function sortFiles(list: FileList | null, rules: Rules, multiple: boolean) {
  const files = [...(list ?? [])];
  const picked = multiple ? files : files.slice(0, 1);
  const good: File[] = [];
  const problems: string[] = [];
  for (const file of picked) {
    const problem = checkFile(file, rules);
    if (problem) problems.push(`${file.name}: ${problem}`);
    else good.push(file);
  }
  return { good, problems };
}

/** "Uploading 2 of 5 · 40%"; a full bar still waits for the server's answer. */
function progressText({ percent, current, total }: UploadProgress) {
  if (percent >= 100) return "Saving…";
  const which = total ? ` ${String(current)} of ${String(total)} ·` : "";
  return `Uploading${which} ${String(Math.round(percent))}%`;
}

/** How long the result stays before the drop zone is as it was. */
const RESULT_MS = 1600;

/**
 * Lies over the dimmed drop zone, so showing it moves nothing: "Uploading",
 * "Saving", then "Saved" for a moment.
 */
function ZoneOverlay({
  uploading,
  failed,
  onCancel,
}: {
  uploading: UploadProgress | null;
  failed: number;
  onCancel: (() => void) | undefined;
}) {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 grid place-items-center p-3">
        <div className="flex animate-in items-center gap-2.5 rounded-full border border-border-strong bg-popover px-5 py-2.5 text-sm font-medium text-popover-foreground shadow-card fade-in motion-reduce:animate-none">
          {uploading ? (
            <span
              role="progressbar"
              aria-label="Uploading"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(uploading.percent)}
              className="flex items-center gap-2.5 tabular-nums"
            >
              <Spinner size="md" className="text-primary-strong" />
              {progressText(uploading)}
            </span>
          ) : failed ? (
            <>
              <CircleAlert aria-hidden="true" className="size-5 text-error" />
              {failed === 1
                ? "1 file failed"
                : `${String(failed)} files failed`}
            </>
          ) : (
            <>
              <CircleCheck aria-hidden="true" className="size-5 text-success" />
              Saved
            </>
          )}
        </div>
      </div>
      {uploading && onCancel ? (
        <IconButton
          size="icon-sm"
          label="Cancel the upload"
          onClick={onCancel}
          className="absolute top-2 right-2"
        >
          <X aria-hidden="true" />
        </IconButton>
      ) : null}
    </>
  );
}

/** True for a moment after an upload ended with something to say. */
function useResultShown(sending: boolean, hasResult: boolean) {
  const [wasSending, setWasSending] = useState(sending);
  const [shown, setShown] = useState(false);
  if (sending !== wasSending) {
    setWasSending(sending);
    setShown(!sending && hasResult);
  }
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => {
      setShown(false);
    }, RESULT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [shown]);
  return shown;
}

/**
 * Drop zone that is also a real file input, so it works by keyboard. It only
 * hands over files that pass the rules and says why others don't. Sending them
 * is the caller's job (see useUploadQueue and <UploadList>). While `uploading`
 * the box dims as it is and a label over it says how far it is; then the box
 * is back to how it was.
 */
export function FileDropzone({
  label,
  hint,
  onFiles,
  multiple = false,
  disabled = false,
  compact = false,
  uploading = null,
  uploaded = null,
  failed = 0,
  onCancel,
  className,
  ...rules
}: Rules & {
  label?: string;
  hint?: ReactNode;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  compact?: boolean;
  uploading?: UploadProgress | null;
  /** What just arrived, for screen readers: "photo.png uploaded". Sighted people see "Saved" for a moment. */
  uploaded?: string | null;
  /** How many of the files did not make it. */
  failed?: number;
  /** Adds a button that stops the upload. */
  onCancel?: () => void;
  className?: string;
}) {
  const id = useId();
  // Moving over a child fires leave and enter in pairs, so they are counted.
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const result = useResultShown(
    uploading !== null,
    Boolean(uploaded) || failed > 0,
  );
  const busy = uploading !== null || result;
  const dim = cn("transition-opacity", busy && "opacity-30");
  const take = (list: FileList | null) => {
    if (disabled || busy) return;
    const { good, problems: found } = sortFiles(list, rules, multiple);
    setProblems(found);
    if (good.length) onFiles(good);
  };
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="relative" aria-busy={uploading ? true : undefined}>
        <label
          onDragEnter={(event) => {
            event.preventDefault();
            depth.current++;
            setOver(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDragLeave={() => {
            depth.current--;
            if (depth.current <= 0) setOver(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            depth.current = 0;
            setOver(false);
            take(event.dataTransfer.files);
          }}
          className={cn(
            "relative flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-3xl border border-dashed border-input bg-card px-5 text-center transition-colors",
            compact ? "py-5" : "py-10",
            busy
              ? "cursor-progress border-border"
              : "hover:border-primary hover:bg-muted",
            "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
            over && !busy && "border-primary bg-primary/10",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          <Upload
            aria-hidden="true"
            className={cn("mb-1 size-6 text-primary-strong", dim)}
          />
          <span className={cn("text-sm font-medium", dim)}>
            {label ??
              (multiple
                ? "Drop files here, or choose them"
                : "Drop a file here, or choose one")}
          </span>
          {hint ? (
            <span
              id={`${id}-hint`}
              className={cn("text-xs text-muted-foreground", dim)}
            >
              {hint}
            </span>
          ) : null}
          <input
            ref={input}
            type="file"
            accept={rules.accept}
            multiple={multiple}
            disabled={disabled}
            // Not `disabled` while sending: that would drop the keyboard focus.
            aria-disabled={busy ? true : undefined}
            aria-describedby={hint ? `${id}-hint` : undefined}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
            onChange={(event) => {
              take(event.target.files);
              // So choosing the same file again counts as a change.
              event.target.value = "";
            }}
            className="absolute size-px opacity-0"
          />
        </label>
        {busy ? (
          <ZoneOverlay
            uploading={uploading}
            failed={failed}
            onCancel={
              onCancel &&
              (() => {
                onCancel();
                // The button goes away, so the focus needs a place.
                input.current?.focus();
              })
            }
          />
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {uploading ? "Uploading" : uploaded}
      </p>
      <Problems list={problems} />
    </div>
  );
}

function Problems({ list }: { list: string[] }) {
  return (
    <div role="alert" className="text-sm font-medium text-error empty:hidden">
      {list.map((problem) => (
        <p key={problem}>{problem}</p>
      ))}
    </div>
  );
}

/** Icon for a file's type; decorative, the name is always next to it. */
export function FileTypeIcon({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  const props = { "aria-hidden": true, className } as const;
  if (type.startsWith("image/")) return <ImageIcon {...props} />;
  if (type.startsWith("video/")) return <Film {...props} />;
  if (type.startsWith("audio/")) return <Music {...props} />;
  return type.startsWith("text/") || type.includes("pdf") ? (
    <FileText {...props} />
  ) : (
    <FileIcon {...props} />
  );
}

/** An object URL for a local file, released when it is no longer shown. */
function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return;
    const next = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is a browser resource tied to this effect
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [file]);
  return url;
}

/** Small preview of a file that is still on this computer. */
export function FileThumb({
  file,
  className,
}: {
  file: File;
  className?: string;
}) {
  const image = file.type.startsWith("image/");
  const url = useObjectUrl(image ? file : null);
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local blob: preview
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <FileTypeIcon type={file.type} className="size-5" />
      )}
    </span>
  );
}

/** How a file that is sent again is doing. */
function RetryState({ item }: { item: UploadItem }) {
  return (
    <p
      role="progressbar"
      aria-label={`Uploading ${item.file.name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={item.percent}
      className="flex items-center gap-1.5 text-muted-foreground tabular-nums"
    >
      <Spinner size="xs" className="text-primary-strong" />
      {item.status === "waiting"
        ? "Waiting"
        : progressText({ percent: item.percent })}
    </p>
  );
}

/**
 * The files that failed, each with retry and remove. What is still being sent
 * shows in the drop zone; a retried file shows its progress in its own row.
 */
export function UploadList({
  items,
  onRemove,
  onRetry,
}: {
  items: UploadItem[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}) {
  const shown = items.filter(
    (item) =>
      item.status === "failed" || (item.listed && item.status !== "done"),
  );
  if (!shown.length) return null;
  return (
    <ul aria-label="Uploads" className="flex flex-col gap-2">
      {shown.map((item) => {
        const failed = item.status === "failed";
        return (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-2xl border border-border-strong bg-card p-2.5 text-sm"
          >
            <FileThumb file={item.file} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="flex items-center gap-2">
                <span className="truncate font-medium">{item.file.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatBytes(item.file.size)}
                </span>
              </p>
              <div className="grid text-xs *:col-start-1 *:row-start-1">
                {item.error ? (
                  <p
                    role={failed ? "alert" : undefined}
                    className={cn(
                      "font-medium text-error",
                      !failed && "invisible",
                    )}
                  >
                    {item.error}
                  </p>
                ) : null}
                {failed ? null : <RetryState item={item} />}
              </div>
            </div>
            <IconButton
              size="icon-sm"
              label={`Try ${item.file.name} again`}
              // Its place stays, so the text beside it doesn't rewrap.
              className={failed ? undefined : "invisible"}
              onClick={() => {
                onRetry(item.id);
              }}
            >
              <RotateCw aria-hidden="true" />
            </IconButton>
            <IconButton
              size="icon-sm"
              label={
                failed
                  ? `Remove ${item.file.name} from the list`
                  : `Cancel ${item.file.name}`
              }
              onClick={() => {
                onRemove(item.id);
              }}
            >
              <X aria-hidden="true" />
            </IconButton>
          </li>
        );
      })}
    </ul>
  );
}

/** A button that opens the file dialog. */
export function UploadButton({
  onFiles,
  multiple = false,
  accept,
  maxSize,
  children = "Upload",
  ...button
}: Rules & {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
} & Omit<ComponentProps<typeof Button>, "onClick" | "type">) {
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  return (
    <span className="inline-flex flex-col items-start gap-1.5">
      <Button
        {...button}
        onClick={() => {
          input.current?.click();
        }}
      >
        {button.loading ? null : <Upload aria-hidden="true" />}
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const { good, problems: found } = sortFiles(
            event.target.files,
            { ...(accept ? { accept } : {}), ...(maxSize ? { maxSize } : {}) },
            multiple,
          );
          setProblems(found);
          event.target.value = "";
          if (good.length) onFiles(good);
        }}
      />
      <Problems list={problems} />
    </span>
  );
}

/** Round picture with a change button; shows the new picture before it is saved. */
export function AvatarUpload({
  name,
  email,
  src,
  onFile,
  loading = false,
  maxSize = 2_000_000,
}: {
  name: string;
  email: string;
  src?: string | null;
  /** The chosen picture, or null when it was removed. */
  onFile: (file: File | null) => void;
  /** The picture is being saved: it dims, with a spinner in its middle. */
  loading?: boolean;
  maxSize?: number;
}) {
  const [file, setFile] = useState<File | null>(null);
  const preview = useObjectUrl(file);
  const choose = (next: File | null) => {
    setFile(next);
    onFile(next);
  };
  return (
    <div aria-busy={loading} className="flex items-center gap-4">
      <span className="relative flex shrink-0">
        <Avatar
          name={name}
          email={email}
          src={preview ?? src}
          size="xl"
          loading={loading}
        />
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border border-border-strong bg-card-solid text-primary-strong"
        >
          <Camera className="size-3.5" />
        </span>
      </span>
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap gap-0.5 sm:gap-2">
          <UploadButton
            size="sm"
            variant="outline"
            accept="image/png,image/jpeg,image/webp"
            maxSize={maxSize}
            disabled={loading}
            aria-label="Change picture"
            onFiles={([next]) => {
              if (next) choose(next);
            }}
          >
            Change
          </UploadButton>
          {file ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={loading}
              onClick={() => {
                choose(null);
              }}
            >
              Remove
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          PNG, JPG or WebP, up to {formatBytes(maxSize)}.
        </p>
      </div>
    </div>
  );
}
