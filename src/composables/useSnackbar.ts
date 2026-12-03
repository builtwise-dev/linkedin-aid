import { ref } from 'vue';
import type { SnackbarQueueMessage as SnackbarMessage } from 'vuetify';

type SnackbarOptions = Exclude<SnackbarMessage, string>;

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

  return { queue, notify, notifySuccess, notifyError, notifyWarn, notifyInfo, errorText };
}
