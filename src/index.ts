import type { App, Plugin } from 'vue';
import './styles/tokens.css';
import MButton from './components/MButton.vue';
import MCalendar from './components/MCalendar.vue';
import MCheckbox from './components/MCheckbox.vue';
import MDate from './components/MDate.vue';
import MDialog from './components/MDialog.vue';
import MDivider from './components/MDivider.vue';
import MInput from './components/MInput.vue';
import MModal from './components/MModal.vue';
import MProgress from './components/MProgress.vue';
import MRadio from './components/MRadio.vue';
import MRating from './components/MRating.vue';
import MSlider from './components/MSlider.vue';
import MTabs from './components/MTabs.vue';
import MToast from './components/MToast.vue';
import MToggle from './components/MToggle.vue';
import MTooltip from './components/MTooltip.vue';
import { dialog } from './components/dialog';

export { MButton, MCalendar, MCheckbox, MDate, MDialog, MDivider, MInput, MModal, MProgress, MRadio, MRating, MSlider, MTabs, MToast, MToggle, MTooltip };
export type { RadioOption } from './components/MRadio.vue';
export type { ButtonExpose, CalendarExpose, ModalExpose, ToastExpose } from './components/expose';
export { dialog, type DialogInput, type DialogOptions, type DialogResult } from './components/dialog';
export * from './core/index';

const components = { MButton, MCalendar, MCheckbox, MDate, MDialog, MDivider, MInput, MModal, MProgress, MRadio, MRating, MSlider, MTabs, MToast, MToggle, MTooltip };

/** Registers every component globally, so templates can use `<m-button>` and friends, and `$dialog`. */
export const MangaUi: Plugin = {
  install(app: App) {
    for (const [name, c] of Object.entries(components)) app.component(name, c);
    app.config.globalProperties.$dialog = dialog;
  },
};
export default MangaUi;

declare module 'vue' {
  export interface GlobalComponents {
    MButton: typeof MButton;
    MCalendar: typeof MCalendar;
    MCheckbox: typeof MCheckbox;
    MDate: typeof MDate;
    MDialog: typeof MDialog;
    MDivider: typeof MDivider;
    MInput: typeof MInput;
    MModal: typeof MModal;
    MProgress: typeof MProgress;
    MRadio: typeof MRadio;
    MRating: typeof MRating;
    MSlider: typeof MSlider;
    MTabs: typeof MTabs;
    MToast: typeof MToast;
    MToggle: typeof MToggle;
    MTooltip: typeof MTooltip;
  }
  export interface ComponentCustomProperties {
    /** Ready-made dialogs: `await $dialog.open({ title: 'Delete it?' })`. */
    $dialog: typeof dialog;
  }
}
