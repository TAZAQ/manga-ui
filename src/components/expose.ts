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
/** What a template ref to `<MCalendar>` gives you. */
export interface CalendarExpose {
  /** Move keyboard focus to the active day (the picked one, else today). */
  focus: () => void;
}
/** What a template ref to `<MModal>` gives you. */
export interface ModalExpose {
  /** Shake the panel: a "no". */
  shake: () => void;
}
