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
}

const state = reactive<PopupConfirmState>({
  open: false,
  title: 'Confirm action',
  message: '',
  confirmText: 'Confirm',
  cancelText: 'Cancel',
  destructive: false,
});

let resolveCurrent: ((confirmed: boolean) => void) | undefined;

export function usePopupConfirm() {
  const confirmAction = (options: PopupConfirmOptions): Promise<boolean> => {
    if (resolveCurrent) settle(false);

    Object.assign(state, {
      ...options,
      title: options.title ?? 'Confirm action',
      confirmText: options.confirmText ?? 'Confirm',
      cancelText: options.cancelText ?? 'Cancel',
      destructive: options.destructive ?? false,
      open: true,
    });

    return new Promise((resolve) => {
      resolveCurrent = resolve;
    });
  };

  const settle = (confirmed: boolean) => {
    const resolve = resolveCurrent;
    resolveCurrent = undefined;
    state.open = false;
    resolve?.(confirmed);
  };

  return { state, confirmAction, settle };
}
