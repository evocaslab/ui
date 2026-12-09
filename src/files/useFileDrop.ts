import { getCurrentScope, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";

import { checkFiles, dragHasFiles, filesOf, type FileReject, type FileRules } from "./fileRules";

/** A path from the desktop shell that was not taken; `type` is never a reason, the shell gives no type. */
export interface PathReject {
  path: string;
  reason: "type" | "count";
  limit?: number;
}

/** What one drop or pick brought: browser `File`s, or file paths from the desktop shell. */
export interface FileDrop {
  files: File[];
  paths: string[];
  rejected: FileReject[];
  rejectedPaths: PathReject[];
}

/** A drag event of the desktop shell, already reduced to its kind and paths. */
export interface ShellDragEvent {
  type: "enter" | "over" | "leave" | "drop";
  paths?: readonly string[];
}

export interface UseFileDropOptions extends Omit<FileRules, "existing"> {
  /** Called with every drop or pick that brought anything, taken or refused. */
  onDrop: (drop: FileDrop) => void;
  /** Where a browser drop is taken. Default the whole document. */
  target?: MaybeRefOrGetter<HTMLElement | Document | null | undefined>;
  /**
   * Subscribe to the shell's own drag and drop, which gives paths and no `DataTransfer`; return the unsubscribe. With
   * Tauri 2: `(handler) => getCurrentWebview().onDragDropEvent(({ payload }) => handler(payload))`.
   */
  shell?: (handler: (event: ShellDragEvent) => void) => (() => void) | Promise<() => void>;
}

export interface FileDropState {
  /** True while files are dragged over the target: show the drop overlay. */
  dragging: Readonly<Ref<boolean>>;
  /** Hand in what a file picker gave (`input.files`); checked by the same rules. */
  take: (files: FileList | readonly File[] | null | undefined) => void;
  /** Stop listening (also done when the component's scope ends). */
  stop: () => void;
}

function baseName(path: string): string {
  return path.split(/[/\\]/).pop() ?? path;
}

/**
 * Can a path be taken under `accept`? Only `.ext` tokens can be checked, the shell gives no type: a path is refused
 * only when `accept` lists extensions and no type token and none of them matches. The backend checks the bytes anyway.
 */
export function pathMatchesAccept(path: string, accept: string | undefined): boolean {
  const tokens = (accept ?? "").split(",").map((token) => token.trim().toLowerCase()).filter((token) => token !== "");
  if (tokens.length === 0 || tokens.some((token) => !token.startsWith("."))) return true;
  const name = baseName(path).toLowerCase();
  return tokens.some((token) => name.endsWith(token));
}

/** Sort shell paths into taken and refused by the same `accept`, `multiple` and `maxFiles` rules as files. */
export function checkPaths(paths: readonly string[], rules: Omit<FileRules, "existing"> = {}): { accepted: string[]; rejected: PathReject[] } {
  const accepted: string[] = [];
  const rejected: PathReject[] = [];
  const room = rules.multiple === false ? 1 : (rules.maxFiles ?? Number.POSITIVE_INFINITY);
  for (const path of paths) {
    if (accepted.includes(path)) continue;
    if (!pathMatchesAccept(path, rules.accept)) rejected.push({ path, reason: "type" });
    else if (accepted.length >= room) rejected.push({ path, reason: "count", limit: room });
    else accepted.push(path);
  }
  return { accepted, rejected };
}

/** Listen for browser drags with files on `target`: `dragging` follows them, a drop hands its files to `take`. */
function listenBrowser(target: HTMLElement | Document, dragging: Ref<boolean>, take: (files: File[]) => void): () => void {
  let depth = 0;
  const handlers: Record<"dragenter" | "dragover" | "dragleave" | "drop", (event: DragEvent) => void> = {
    dragenter: () => {
      depth += 1;
      dragging.value = true;
    },
    dragover: (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    },
    dragleave: () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) dragging.value = false;
    },
    drop: (event) => {
      event.preventDefault();
      depth = 0;
      dragging.value = false;
      take(filesOf(event.dataTransfer));
    },
  };
  const names = Object.keys(handlers) as (keyof typeof handlers)[];
  // Drags of text or links are not ours: only a drag that carries files reaches a handler.
  const listener = (event: Event): void => {
    const drag = event as DragEvent;
    if (dragHasFiles(drag.dataTransfer)) handlers[event.type as keyof typeof handlers](drag);
  };
  for (const name of names) target.addEventListener(name, listener);
  return () => {
    for (const name of names) target.removeEventListener(name, listener);
  };
}

/** Subscribe to the shell's drags; the returned function unsubscribes, also when the subscription resolves later. */
function listenShell(shell: NonNullable<UseFileDropOptions["shell"]>, dragging: Ref<boolean>, take: (paths: readonly string[]) => void): () => void {
  let stopped = false;
  let unlisten: (() => void) | undefined;
  const subscribed = shell((event) => {
    dragging.value = event.type === "enter" || event.type === "over";
    if (event.type === "drop") take(event.paths ?? []);
  });
  void Promise.resolve(subscribed)
    .then((resolved) => {
      if (stopped) resolved();
      else unlisten = resolved;
    })
    .catch(() => undefined);
  return () => {
    stopped = true;
    unlisten?.();
  };
}

/**
 * Take files dropped on the page (browser `DataTransfer`) or on the desktop shell's window (paths), or picked with an
 * input, checked by one set of rules (`checkFiles`). A drop never replaces the page.
 */
export function useFileDrop(options: UseFileDropOptions): FileDropState {
  const dragging = ref(false);

  function report(drop: FileDrop): void {
    if (drop.files.length + drop.paths.length + drop.rejected.length + drop.rejectedPaths.length > 0) options.onDrop(drop);
  }
  function take(files: FileList | readonly File[] | null | undefined): void {
    const { accepted, rejected } = checkFiles([...(files ?? [])], options);
    report({ files: accepted, paths: [], rejected, rejectedPaths: [] });
  }
  function takePaths(paths: readonly string[]): void {
    const { accepted, rejected } = checkPaths(paths, options);
    report({ files: [], paths: accepted, rejected: [], rejectedPaths: rejected });
  }

  const stopWatch = watch(
    () => toValue(options.target) ?? (typeof document === "undefined" ? undefined : document),
    (target, _old, onCleanup) => {
      if (target) onCleanup(listenBrowser(target, dragging, take));
    },
    { immediate: true },
  );
  const stopShell = options.shell ? listenShell(options.shell, dragging, takePaths) : undefined;

  let stopped = false;
  function stop(): void {
    if (stopped) return;
    stopped = true;
    stopWatch();
    stopShell?.();
    dragging.value = false;
  }
  if (getCurrentScope()) onScopeDispose(stop);

  return { dragging, take, stop };
}
