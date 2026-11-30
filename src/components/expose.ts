/** What a template ref to `<MButton>` gives you. */
export interface ButtonExpose {
  /** The impact a click throws. */
  impact: () => void;
  /** Land a check on the button; it goes after `hold` seconds (0 keeps it). */
  done: (hold?: number) => void;
}
/** What a template ref to `<MToast>` gives you. */
export interface ToastExpose {
  /** Show `text`; showing again replaces the text and restarts the timer. */
  show: (text: string) => void;
  /** Shrink away now. */
  hide: () => void;
}
