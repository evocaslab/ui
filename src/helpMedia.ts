/** The optional picture of a `UiHelpHint`: a short muted clip, or a still alone. */
export interface HelpMedia {
  /** What the clip or still shows, in words. Required, always visible: the media is never the only explanation. */
  description: string;
  /** The still: shown without `src`, under `prefers-reduced-motion`, when the clip fails, and while it loads. */
  poster: string;
  /** A small WebM or MP4. Played muted; loaded only when the hint is first opened. */
  src?: string;
}
