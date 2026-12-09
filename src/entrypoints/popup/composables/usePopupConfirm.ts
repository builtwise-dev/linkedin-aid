import { reactive } from 'vue';

export interface PopupConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

interface PopupConfirmState extends Required<PopupConfirmOptions> {
  open: boolean;
  pending: boolean;
}

const state = reactive<PopupConfirmState>({
  open: false,
  title: 'Confirm action',
  message: '',
  confirmText: 'Confirm',
  cancelText: 'Cancel',
  destructive: false,
  pending: false,
});

let resolveCurrent: ((confirmed: boolean) => void) | undefined;
let rejectCurrent: ((error: unknown) => void) | undefined;
let actionCurrent: (() => Promise<void>) | undefined;

export function usePopupConfirm() {
  const requestPopupConfirmation = (
    options: PopupConfirmOptions,
    action?: () => Promise<void>,
  ): Promise<boolean> => {
    if (state.pending) return Promise.resolve(false);
    if (resolveCurrent) closePopupConfirmation(false);

    Object.assign(state, {
      ...options,
      title: options.title ?? 'Confirm action',
      confirmText: options.confirmText ?? 'Confirm',
      cancelText: options.cancelText ?? 'Cancel',
      destructive: options.destructive ?? false,
      pending: false,
      open: true,
    });
    actionCurrent = action;

    return new Promise((resolve, reject) => {
      resolveCurrent = resolve;
      rejectCurrent = reject;
    });
  };

  const runPopupConfirmation = async () => {
    if (state.pending) return;
    if (!actionCurrent) {
      closePopupConfirmation(true);
      return;
    }

    state.pending = true;
    try {
      await actionCurrent();
      closePopupConfirmation(true);
    } catch (error) {
      const reject = rejectCurrent;
      resetPopupConfirmation();
      reject?.(error);
    }
  };

  const closePopupConfirmation = (confirmed: boolean) => {
    const resolve = resolveCurrent;
    resetPopupConfirmation();
    resolve?.(confirmed);
  };

  const resetPopupConfirmation = () => {
    resolveCurrent = undefined;
    rejectCurrent = undefined;
    actionCurrent = undefined;
    state.pending = false;
    state.open = false;
  };

  return {
    popupConfirmationState: state,
    requestPopupConfirmation,
    runPopupConfirmation,
    closePopupConfirmation,
  };
}
