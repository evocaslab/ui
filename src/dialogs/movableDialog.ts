import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  useId,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { useDisplay } from 'vuetify'

import { DEFAULT_STORAGE_PREFIX } from './dialogText'

/**
 * Dialogs can be dragged by their title bar and expanded to full screen (button or double-click on the
 * title). On a phone (`xs`) every dialog is full screen already, so neither applies there. The position resets
 * each time the dialog opens; the full-screen choice is remembered per dialog in the browser.
 */

export interface Offset {
  x: number
  y: number
}

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Viewport {
  width: number
  height: number
}

const NO_OFFSET: Offset = { x: 0, y: 0 }

/** Pointer travel (px) before a press on the title starts a drag, so a click or double-click never moves it. */
export const DRAG_THRESHOLD = 3

type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>

/** Clamp one axis: move by `delta`, but no further than `low` back or `high` forward (0 when it does not fit). */
function clampAxis(delta: number, low: number, high: number): number {
  if (high < low) return 0
  return Math.min(Math.max(delta, low), high)
}

/**
 * The dialog's offset after dragging by `delta` from `origin`, kept inside the viewport: `box` is where the
 * dialog was on screen when the drag started (at `origin`).
 */
export interface ClampOffsetOptions {
  origin: Offset
  delta: Offset
  box: Box
  viewport: Viewport
}

export function clampOffset({ origin, delta, box, viewport }: ClampOffsetOptions): Offset {
  return {
    x: origin.x + clampAxis(delta.x, -box.left, viewport.width - box.right),
    y: origin.y + clampAxis(delta.y, -box.top, viewport.height - box.bottom),
  }
}

/** True for a press on a control inside the title (close, full screen, a link): that is not a drag. */
export function onControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('button, a, input, textarea, select, [role="button"]') !== null
}

/** The browser's storage, or an empty one where it is blocked (private window, site data off). */
function browserStorage(): FlagStorage {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => undefined }
  }
}

export function savedFullscreen(
  name: string,
  storage: FlagStorage = browserStorage(),
  prefix: string = DEFAULT_STORAGE_PREFIX,
): boolean {
  try {
    return storage.getItem(prefix + name) === '1'
  } catch {
    return false
  }
}

export interface SaveFullscreenOptions {
  storage?: FlagStorage
  prefix?: string
}

export function saveFullscreen(
  name: string,
  on: boolean,
  { storage = browserStorage(), prefix = DEFAULT_STORAGE_PREFIX }: SaveFullscreenOptions = {},
): void {
  try {
    storage.setItem(prefix + name, on ? '1' : '0')
  } catch {
    // The choice is only a convenience: it lasts for this page view.
  }
}

export interface DialogFrame {
  /** Whether the dialog fills the screen: always on a phone, else the user's choice. */
  fullscreen: ComputedRef<boolean>
  /** The full-screen button shows and the double-click works (not on a phone). */
  canExpand: ComputedRef<boolean>
  /** The title bar drags the dialog (not on a phone, not while full screen). */
  canMove: ComputedRef<boolean>
  offset: Ref<Offset>
  /** Id of the title text; `MovableDialog` points the dialog's `aria-labelledby` (on the `role="dialog"` root) at it. */
  titleId: string
  /** `content-props` for `v-dialog`: shifts its content by the drag offset. */
  contentProps: ComputedRef<Record<string, unknown>>
  toggleFullscreen: () => void
  onPointerdown: (event: PointerEvent) => void
  onDblclick: (event: MouseEvent) => void
}

export const dialogFrameKey: InjectionKey<DialogFrame> = Symbol('dialogFrame')

/** `content-props` for `v-dialog`: the dialog class, plus a translate by the drag offset (none when full screen). */
function dialogContentProps(fullscreen: boolean, { x, y }: Offset): Record<string, unknown> {
  const labelled = { class: 'ui-dialog' }
  if (fullscreen || (x === 0 && y === 0)) return labelled
  return { ...labelled, style: { translate: `${String(x)}px ${String(y)}px` } }
}

/** A resized window re-centres the dialog, so an old offset could push it off screen. */
function recentreOnResize(offset: Ref<Offset>): void {
  const recentre = (): void => {
    offset.value = NO_OFFSET
  }
  onMounted(() => {
    window.addEventListener('resize', recentre)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('resize', recentre)
  })
}

/** Start dragging the title bar that received `event`: moves `offset` until the pointer is released. */
function startDrag(event: PointerEvent, offset: Ref<Offset>): void {
  const handle = event.currentTarget
  if (!(handle instanceof HTMLElement)) return
  const content = handle.closest('.v-overlay__content')
  if (content === null) return
  const box = content.getBoundingClientRect()
  const origin = offset.value
  const startX = event.clientX
  const startY = event.clientY
  let dragging = false

  const move = (moveEvent: PointerEvent): void => {
    const delta = { x: moveEvent.clientX - startX, y: moveEvent.clientY - startY }
    if (!dragging && Math.hypot(delta.x, delta.y) < DRAG_THRESHOLD) return
    dragging = true
    offset.value = clampOffset({
      origin,
      delta,
      box,
      viewport: { width: window.innerWidth, height: window.innerHeight },
    })
  }
  const stop = (): void => {
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', stop)
    handle.removeEventListener('pointercancel', stop)
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
  }
  handle.setPointerCapture(event.pointerId)
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', stop)
  handle.addEventListener('pointercancel', stop)
}

/**
 * Drag and full-screen state for one dialog; `name` keys the remembered full-screen choice. With `expandable` off
 * (a small confirmation) the dialog still moves but has no full-screen button.
 */
export interface DialogFrameOptions {
  expandable?: MaybeRefOrGetter<boolean>
  prefix?: string
}

export function useDialogFrame(
  name: string,
  open: MaybeRefOrGetter<boolean>,
  { expandable = true, prefix = DEFAULT_STORAGE_PREFIX }: DialogFrameOptions = {},
): DialogFrame {
  const { xs } = useDisplay()
  const expanded = ref(savedFullscreen(name, undefined, prefix))
  const offset = ref<Offset>(NO_OFFSET)
  const titleId = useId()
  const canExpand = computed(() => !xs.value && toValue(expandable))
  const fullscreen = computed(() => xs.value || (expanded.value && toValue(expandable)))
  const canMove = computed(() => !fullscreen.value)

  const contentProps = computed(() => dialogContentProps(fullscreen.value, offset.value))

  watch(
    () => toValue(open),
    (isOpen) => {
      if (isOpen) offset.value = NO_OFFSET
    },
  )

  function toggleFullscreen(): void {
    if (!canExpand.value) return
    expanded.value = !expanded.value
    offset.value = NO_OFFSET
    saveFullscreen(name, expanded.value, { prefix })
  }

  function onPointerdown(event: PointerEvent): void {
    if (!canMove.value || event.button !== 0 || onControl(event.target)) return
    startDrag(event, offset)
  }

  function onDblclick(event: MouseEvent): void {
    if (!onControl(event.target)) toggleFullscreen()
  }

  recentreOnResize(offset)

  return { fullscreen, canExpand, canMove, offset, titleId, contentProps, toggleFullscreen, onPointerdown, onDblclick }
}
