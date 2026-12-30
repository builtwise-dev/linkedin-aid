import { ref } from 'vue';
import type { SnackbarQueueMessage as SnackbarMessage } from 'vuetify';

type SnackbarOptions = Exclude<SnackbarMessage, string>;

/** A message whose button takes the action back. */
interface UndoMessage extends SnackbarOptions {
  onUndo: () => void;
}

const queue = ref<SnackbarMessage[]>([]);

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

export function useSnackbar() {
  const notify = (message: SnackbarMessage) => {
    queue.value.push(message);
  };

  const notifySuccess = (text: string, options: SnackbarOptions = {}) =>
    notify({ text, title: 'Success', color: 'success', prependIcon: 'mdi-check-circle', ...options });

  const notifyError = (text: string, options: SnackbarOptions = {}) =>
    notify({ text, title: 'Action failed', color: 'error', prependIcon: 'mdi-alert-circle', timeout: 6000, ...options });

  const notifyWarn = (text: string, options: SnackbarOptions = {}) =>
    notify({ text, title: 'Needs attention', color: 'warning', prependIcon: 'mdi-alert', ...options });

  const notifyInfo = (text: string, options: SnackbarOptions = {}) =>
    notify({ text,  title: 'Notice', color: 'info', prependIcon: 'mdi-information', ...options });

  /** Tells what was done, with an Undo button in place of the usual one. */
  const notifyUndo = (text: string, onUndo: () => void) => {
    const message: UndoMessage = { text, onUndo, timeout: 6000, location: 'bottom' };
    notify(message);
  };

  return {
    queue,
    notify,
    notifyUndo,
    notifySuccess,
    notifyError,
    notifyWarn,
    notifyInfo,
    errorText,
  };
}
