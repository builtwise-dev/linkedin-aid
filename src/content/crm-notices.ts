import { browser } from 'wxt/browser';
import { MessageType } from '@/constants/message-types';
import styles from '@/content/crm-notice.css?inline';
import type { CrmPageNotice, CrmPageUpdate } from '@/types/crm/page-notice';

type Slot = CrmPageNotice['slot'];
type State = CrmPageNotice['state'];

/** The rest is in the comparison. */
const SHOWN_CHANGES = 3;

/** A comparison is usually faster than this, and then needs no message. */
const CHECKING_DELAY = 1_000;

/** How long a message stays; the others stay until they are closed or replaced. */
const DURATIONS: Partial<Record<State, number>> = { available: 20_000, updated: 8_000 };

const INFO_PATH = 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z';
const PROGRESS_PATH = 'M12 4V2A10 10 0 0 0 2 12h2a8 8 0 0 1 8-8Z';
const ICON_PATHS: Record<State, string> = {
  checking: PROGRESS_PATH,
  updating: PROGRESS_PATH,
  available: INFO_PATH,
  updated: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2 15-5-5 1.4-1.4 3.6 3.6 7.6-7.6L19 8l-9 9Z',
  failed: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z',
};
const CLOSE_PATH =
  'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4Z';

const isInProgress = (state: State) => state === 'checking' || state === 'updating';

function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  ...children: (Node | string)[]
) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  result.append(...children);
  return result;
}

function icon(path: string, className = '') {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  const shape = document.createElementNS(namespace, 'path');
  shape.setAttribute('d', path);
  svg.append(shape);
  return svg;
}

function button(label: string, className: string, onClick: () => void) {
  const result = element('button', className, label);
  result.type = 'button';
  // LinkedIn's scripts must not be able to press the buttons.
  result.addEventListener('click', (event) => {
    if (event.isTrusted) onClick();
  });
  return result;
}

/**
 * Shows messages of the extension on LinkedIn pages. They live in a closed shadow root, so the
 * page neither styles them nor reads the CRM values in them.
 */
class CrmNotices {
  private host?: HTMLElement;
  private list = element('div', 'notices');
  private cards = new Map<Slot, { element: HTMLElement; state: State }>();
  private timers = new Map<Slot, ReturnType<typeof setTimeout>>();
  /** Changes that were closed or timed out, so another capture of the page does not repeat them. */
  private seenUpdate?: string;

  show(notice: CrmPageNotice) {
    const { slot, state } = notice;

    if (state === 'checking') {
      if (this.cards.has(slot)) return;
      clearTimeout(this.timers.get(slot));
      this.timers.set(
        slot,
        setTimeout(() => this.render(notice), CHECKING_DELAY),
      );
      return;
    }

    const isSeen = state === 'available' && this.updateKey(notice.update) === this.seenUpdate;
    // The result of the member's own click counts more than another comparison.
    const isUpdating = this.cards.get(slot)?.state === 'updating';
    if (isSeen || (state === 'available' && isUpdating)) {
      if (!isUpdating) this.remove(slot);
      return;
    }

    this.render(notice);
  }

  /** The page's record has nothing to update, or another one was opened. */
  clear() {
    const state = this.cards.get('record')?.state;
    // The member still wants to know what came of an update.
    if (state === 'updating' || state === 'updated') return;

    this.remove('record');
  }

  private updateKey = (update?: CrmPageUpdate) =>
    update && [update.recordId, ...update.signatures].join('\n');

  private render(notice: CrmPageNotice) {
    const { slot, state, title, text, changes = [], update } = notice;

    const closeButton = button('', 'close', () => this.close(notice));
    closeButton.setAttribute('aria-label', 'Close');
    closeButton.append(icon(CLOSE_PATH));

    const card = element(
      'div',
      'notice',
      element(
        'div',
        'header',
        icon(ICON_PATHS[state], isInProgress(state) ? 'icon spinning' : 'icon'),
        element('div', 'title', title),
        closeButton,
      ),
    );
    card.dataset.state = state;

    if (text) card.append(element('div', 'text', text));
    if (changes.length) card.append(this.renderChanges(changes));
    if (update && !isInProgress(state)) card.append(this.renderActions(notice, update));

    const current = this.cards.get(slot);
    this.cards.set(slot, { element: card, state });
    if (current) {
      card.style.animation = 'none';
      current.element.replaceWith(card);
    } else {
      this.list.append(card);
    }
    void this.mount();

    const startTimer = () => {
      // A replaced card loses the focus, which must not close the new one.
      if (this.cards.get(slot)?.element !== card) return;

      clearTimeout(this.timers.get(slot));
      const duration = DURATIONS[state];
      if (duration)
        this.timers.set(
          slot,
          setTimeout(() => this.close(notice), duration),
        );
    };
    const stopTimer = () => clearTimeout(this.timers.get(slot));

    // Nothing disappears while it is read or used.
    card.addEventListener('pointerenter', stopTimer);
    card.addEventListener('focusin', stopTimer);
    card.addEventListener('pointerleave', startTimer);
    card.addEventListener('focusout', startTimer);
    startTimer();
  }

  private renderChanges(changes: NonNullable<CrmPageNotice['changes']>) {
    const items = changes.slice(0, SHOWN_CHANGES).map(({ label, from, to }) => {
      const item = element('li', '', element('span', 'label', label));
      if (from) item.append(element('span', 'from', `${from} → `));
      item.append(element('span', 'to', to));
      return item;
    });

    const hiddenCount = changes.length - SHOWN_CHANGES;
    if (hiddenCount > 0) items.push(element('li', 'from', `+${hiddenCount} more`));

    return element('ul', 'changes', ...items);
  }

  private renderActions(notice: CrmPageNotice, update: CrmPageUpdate) {
    const compareButton = (className: string) =>
      button('Compare', className, () => void this.send(MessageType.CRM_NOTICE_COMPARE, update));
    if (notice.needsComparison) return element('div', 'actions', compareButton('primary'));

    return element(
      'div',
      'actions',
      button(notice.state === 'failed' ? 'Try again' : 'Update now', 'primary', () => {
        this.render({
          slot: notice.slot,
          state: 'updating',
          title: `Updating ${update.name}…`,
          changes: notice.changes,
        });
        void this.send(MessageType.CRM_NOTICE_UPDATE, update);
      }),
      compareButton(''),
    );
  }

  private async send(type: MessageType, update: CrmPageUpdate) {
    try {
      await browser.runtime.sendMessage({ type, update });
    } catch {
      // The extension was updated, so this page still runs its old version.
      this.render({
        slot: 'record',
        state: 'failed',
        title: 'LinkedIn AID was updated',
        text: 'Reload this page to use it again.',
      });
    }
  }

  private close(notice: CrmPageNotice) {
    if (notice.state === 'available') this.seenUpdate = this.updateKey(notice.update);
    this.remove(notice.slot);
  }

  private remove(slot: Slot) {
    clearTimeout(this.timers.get(slot));
    this.timers.delete(slot);
    const card = this.cards.get(slot);
    this.cards.delete(slot);
    card?.element.remove();
  }

  private async mount() {
    if (!this.host) {
      this.host = element('linkedin-aid-notices' as 'div', '');
      this.list.setAttribute('role', 'status');

      const root = this.host.attachShadow({ mode: 'closed' });
      root.append(element('style', '', styles), this.list);
    }
    // LinkedIn may replace what is on the page.
    if (!this.host.isConnected) document.documentElement.append(this.host);

    const { theme } = await browser.storage.local.get('theme').catch(() => ({ theme: undefined }));
    const isDark =
      theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    this.host.dataset.theme = isDark ? 'dark' : 'light';
  }
}

export function listenForCrmNotices() {
  const notices = new CrmNotices();

  browser.runtime.onMessage.addListener((message) => {
    if (message?.type === MessageType.CRM_NOTICE_SHOW) notices.show(message.notice);
    if (message?.type === MessageType.CRM_NOTICE_CLEAR) notices.clear();
  });
}
