import { createApp, h, ref } from 'vue';
import MDialog from './MDialog.vue';

/** A field in a dialog: its value comes back in the result. */
export interface DialogInput {
  /** Visible label. */
  label: string;
  /** Starting text. */
  value?: string;
  /** Hint shown while the field is empty. */
  placeholder?: string;
  /** Checked on submit and then on every key: return an error message, or `undefined` when the value is fine. */
  validate?: (value: string) => string | undefined;
}

/** What `dialog.open()` takes: `MDialog`'s props. */
export interface DialogOptions {
  /** Heading, and the dialog's accessible name. */
  title: string;
  /** The question or message under the heading. */
  text?: string;
  /** Label of the confirming button. */
  confirm?: string;
  /** Label of the canceling button; `false` leaves only the confirming one. */
  cancel?: string | false;
  /** `danger` is for destructive actions: red, a rumble, and No gets the focus. */
  tone?: 'default' | 'danger';
  /** Escape and ✕ close it; turn off for a question that must be answered. */
  dismissible?: boolean;
  /** Accessible name of the ✕ button. */
  closeLabel?: string;
  /** Ask for text, too. */
  input?: DialogInput;
}

/** How a dialog ended. `closed` (✕ or Escape) always comes with `canceled`. */
export interface DialogResult {
  /** The confirming button (or Enter) answered. */
  confirmed: boolean;
  /** Anything but confirming: the canceling button, ✕ or Escape. */
  canceled: boolean;
  /** ✕ or Escape. */
  closed: boolean;
  /** The field's text, when there is a field and the dialog was confirmed. */
  value?: string;
}

let nextDialog = 0;

/** Ready-made dialogs from code. Also `this.$dialog` in templates once the plugin is installed. */
export const dialog = {
  /** Open an `MDialog` and wait for the answer. One opened while another is open goes on top of it. */
  open(options: DialogOptions): Promise<DialogResult> {
    return new Promise((resolve) => {
      const host = document.createElement('div');
      document.body.append(host);
      const open = ref(true);
      const view = (): ReturnType<typeof h> =>
        h(MDialog, {
          ...options,
          modelValue: open.value,
          'onUpdate:modelValue': (v: boolean) => {
            open.value = v;
          },
          onResult: resolve,
          onClosed: () => {
            app.unmount();
            host.remove();
          },
        });
      // Each root starts useId() at zero, even when another dialog is still open.
      const app = createApp(view);
      app.config.idPrefix = `m-dialog-${String(++nextDialog)}`;
      app.mount(host);
    });
  },
};
