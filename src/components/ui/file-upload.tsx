"use client";

import { cn } from "cn";
import {
  Camera,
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
import { LoadingBar } from "./spinner";
import type { UploadItem } from "./use-upload-queue";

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

/**
 * Drop zone that is also a real file input, so it works by keyboard. It only
 * hands over files that pass the rules and says why others don't. Sending them
 * is the caller's job (see useUploadQueue and <UploadList>).
 */
export function FileDropzone({
  label,
  hint,
  onFiles,
  multiple = false,
  disabled = false,
  compact = false,
  className,
  ...rules
}: Rules & {
  label?: string;
  hint?: ReactNode;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const id = useId();
  // Moving over a child fires leave and enter in pairs, so they are counted.
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const take = (list: FileList | null) => {
    if (disabled) return;
    const { good, problems: found } = sortFiles(list, rules, multiple);
    setProblems(found);
    if (good.length) onFiles(good);
  };
  return (
    <div className={cn("flex flex-col gap-2", className)}>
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
          "hover:border-primary hover:bg-muted has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
          over && "border-primary bg-primary/10",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        <Upload
          aria-hidden="true"
          className="mb-1 size-6 text-primary-strong"
        />
        <span className="text-sm font-medium">
          {label ??
            (multiple
              ? "Drop files here, or choose them"
              : "Drop a file here, or choose one")}
        </span>
        {hint ? (
          <span id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </span>
        ) : null}
        <input
          type="file"
          accept={rules.accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => {
            take(event.target.files);
            // So choosing the same file again counts as a change.
            event.target.value = "";
          }}
          className="absolute size-px opacity-0"
        />
      </label>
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

function Thumb({ file }: { file: File }) {
  const image = file.type.startsWith("image/");
  const url = useObjectUrl(image ? file : null);
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-muted text-muted-foreground">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local blob: preview
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <FileTypeIcon type={file.type} className="size-5" />
      )}
    </span>
  );
}

/** Progress of each file, with cancel, retry and remove. */
export function UploadList({
  items,
  onRemove,
  onRetry,
}: {
  items: UploadItem[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}) {
  if (!items.length) return null;
  return (
    <ul aria-label="Uploads" className="flex flex-col gap-2">
      {items.map((item) => {
        const failed = item.status === "failed";
        const done = item.status === "done";
        return (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-2xl border border-border-strong bg-card p-2.5 text-sm"
          >
            <Thumb file={item.file} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="flex items-center gap-2">
                <span className="truncate font-medium">{item.file.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatBytes(item.file.size)}
                </span>
              </p>
              {failed ? (
                <p role="alert" className="text-xs font-medium text-error">
                  {item.error}
                </p>
              ) : done ? (
                <p
                  role="status"
                  className="flex items-center gap-1 text-xs font-medium text-success"
                >
                  <CircleCheck aria-hidden="true" className="size-3.5" />
                  Uploaded
                </p>
              ) : item.status === "waiting" ? (
                <p className="text-xs text-muted-foreground">Waiting</p>
              ) : (
                <LoadingBar
                  label={`Uploading ${item.file.name}`}
                  value={item.percent}
                  size="sm"
                  showValue
                />
              )}
            </div>
            {failed ? (
              <IconButton
                size="icon-sm"
                label={`Try ${item.file.name} again`}
                onClick={() => {
                  onRetry(item.id);
                }}
              >
                <RotateCw aria-hidden="true" />
              </IconButton>
            ) : null}
            <IconButton
              size="icon-sm"
              label={
                failed || done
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
  maxSize = 2_000_000,
}: {
  name: string;
  email: string;
  src?: string | null;
  /** The chosen picture, or null when it was removed. */
  onFile: (file: File | null) => void;
  maxSize?: number;
}) {
  const [file, setFile] = useState<File | null>(null);
  const preview = useObjectUrl(file);
  const choose = (next: File | null) => {
    setFile(next);
    onFile(next);
  };
  return (
    <div className="flex items-center gap-4">
      <span className="relative">
        <Avatar name={name} email={email} src={preview ?? src} size="xl" />
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border border-border-strong bg-card-solid text-primary-strong"
        >
          <Camera className="size-3.5" />
        </span>
      </span>
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap gap-2">
          <UploadButton
            size="sm"
            variant="outline"
            accept="image/png,image/jpeg,image/webp"
            maxSize={maxSize}
            onFiles={([next]) => {
              if (next) choose(next);
            }}
          >
            Change picture
          </UploadButton>
          {file ? (
            <Button
              size="sm"
              variant="ghost"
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
