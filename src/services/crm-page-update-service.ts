import { gql, type DocumentNode } from '@apollo/client';
import { browser } from 'wxt/browser';
import personStatusSource from '@/graphql/operations/crm-person-status.graphql?raw';
import companyStatusSource from '@/graphql/operations/crm-saved-company-status.graphql?raw';
import workspacesSource from '@/graphql/operations/crm-workspaces.graphql?raw';
import saveCompanySource from '@/graphql/operations/save-crm-company.graphql?raw';
import savePersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import type { SavedCrmCompany } from '@/composables/crm/useCrmCompanies';
import type { SavedCrmPerson } from '@/composables/crm/useCrmPeople';
import { MessageType } from '@/constants/message-types';
import { CRM_ACTIVE_WORKSPACE_KEY, CRM_DISMISSED_CHANGES_KEY } from '@/constants/workspace';
import { db } from '@/db/schema';
import { apolloClient } from '@/graphql/client';
import { workspaceContext } from '@/graphql/workspace-context';
import { getLeadPersonIds, salesNavigatorIdFromUrn } from '@/helpers/crm-person-helper';
import {
  changeSignature,
  getCompanySuggestions,
  getPersonSuggestions,
  type CrmRecordSuggestion,
} from '@/helpers/crm-record-suggestions-helper';
import { getCrmSaveFailure } from '@/helpers/crm-sync-helper';
import { getLinkedInRecordFromUrl } from '@/helpers/url-helpers';
import {
  clearPageNotice,
  getCrmUpdateSettings,
  setTabBadge,
  showPageNotice,
} from '@/services/page-notice-service';
import { storageService } from '@/services/storage-service';
import { auth } from '@/utils/firebase';
import type { CrmPageUpdate, LinkedInRecord } from '@/types/crm/page-notice';
import type { Company } from '@/types/linkedin/company/company';
import type { Lead } from '@/types/linkedin/lead/lead';

/** LinkedIn sends the parts of a profile one after another, which are compared together. */
const CAPTURE_DELAY = 1_000;

/** A page opened without a new capture; long enough for the capture to come first. */
const OPEN_DELAY = 4_000;

/** Older captures say little about what the page shows now. */
const MAX_CAPTURE_AGE = 60 * 60 * 1_000;

const personQuery = gql(personStatusSource) as DocumentNode;
const companyQuery = gql(companyStatusSource) as DocumentNode;
const workspacesQuery = gql(workspacesSource) as DocumentNode;
const savePersonMutation = gql(savePersonSource) as DocumentNode;
const saveCompanyMutation = gql(saveCompanySource) as DocumentNode;

type Suggestion = CrmRecordSuggestion<unknown>;

/** What is captured of the record that a page shows. */
type Capture = { type: 'person'; leads: Lead[] } | { type: 'company'; company: Company };

const recordKey = (record?: LinkedInRecord) => record && `${record.type}:${record.id}`;

async function getCapture({ type, id }: LinkedInRecord): Promise<Capture | undefined> {
  if (type === 'company') {
    const company = await db.companies.get(`urn:li:fs_salesCompany:${id}`);
    return company && { type, company };
  }

  // The rest of a lead's URN depends on how the profile was opened.
  const prefix = 'urn:li:fs_salesProfile:';
  const found = await db.leads
    .where('entityUrn')
    .startsWithAnyOf(`${prefix}(${id}`, `${prefix}${id}`)
    .toArray();
  const leads = found.filter((lead) => salesNavigatorIdFromUrn(lead.entityUrn) === id);
  return leads.length ? { type, leads } : undefined;
}

const capturedAt = (capture: Capture) =>
  capture.type === 'company'
    ? capture.company.updatedAt
    : Math.max(...capture.leads.map(({ updatedAt }) => updatedAt));

/** The captured companies of the leads' positions, with the ones assigned by hand. */
async function getPositionContext(leads: Lead[]) {
  const stored = await db.leadPositionRelations.bulkGet(leads.map(({ entityUrn }) => entityUrn));
  const relations = Object.fromEntries(
    stored.flatMap((item) => (item ? [[item.leadUrn, item.relations] as const] : [])),
  );

  const urns = new Set([
    ...Object.values(relations).flatMap((item) => Object.values(item)),
    ...leads
      .flatMap(({ main, searchResult }) => [
        ...(main?.positions ?? []),
        ...(searchResult?.currentPositions ?? []),
      ])
      .flatMap(
        ({ companyUrn, companyUrnResolutionResult }) =>
          companyUrn || companyUrnResolutionResult?.entityUrn || [],
      ),
  ]);
  const companies = await db.companies.bulkGet([...urns]);

  return {
    relations,
    companies: Object.fromEntries(
      companies.flatMap((company) => (company ? [[company.entityUrn, company] as const] : [])),
    ),
  };
}

/** The workspace of the popup: the chosen one, or the first. */
async function getWorkspaceId(): Promise<string | undefined> {
  const local = await storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY);
  const chosen: string | undefined = local[CRM_ACTIVE_WORKSPACE_KEY];
  if (chosen) return chosen;

  const { data } = await apolloClient.query<{ crmWorkspaces: { id: string }[] }>({
    query: workspacesQuery,
  });
  return data?.crmWorkspaces[0]?.id;
}

/** Compares a capture with its CRM record; gives nothing when it is not saved or the same. */
async function getSuggestion(
  capture: Capture,
  workspaceId: string,
): Promise<Suggestion | undefined> {
  const local = await storageService.getLocal(CRM_DISMISSED_CHANGES_KEY);
  const dismissed = local[CRM_DISMISSED_CHANGES_KEY] ?? {};
  const context = workspaceContext(workspaceId);

  if (capture.type === 'company') {
    const id = capture.company.entityUrn.split(':').pop();
    const { data } = await apolloClient.query<{ company: SavedCrmCompany | null }>({
      query: companyQuery,
      variables: { linkedinUrn: `urn:li:organization:${id}` },
      fetchPolicy: 'no-cache',
      context,
    });
    return data?.company
      ? getCompanySuggestions([data.company], [capture.company], dismissed)[0]
      : undefined;
  }

  const ids = capture.leads.map(getLeadPersonIds);
  const linkedinMemberId = ids.find((item) => item.linkedinMemberId)?.linkedinMemberId;
  const salesNavigatorId = ids.find((item) => item.salesNavigatorId)?.salesNavigatorId;

  const { data } = await apolloClient.query<{ person: SavedCrmPerson | null }>({
    query: personQuery,
    variables: {
      linkedinMemberId: linkedinMemberId ?? null,
      salesNavigatorId: salesNavigatorId ?? null,
    },
    fetchPolicy: 'no-cache',
    context,
  });
  if (!data?.person) return undefined;

  const requests = linkedinMemberId
    ? await db.connectionRequests.where('memberId').equals(linkedinMemberId).toArray()
    : [];
  return getPersonSuggestions(
    [data.person],
    capture.leads,
    await getPositionContext(capture.leads),
    requests,
    dismissed,
  )[0];
}

/** Tells on LinkedIn pages what is new about CRM records, and updates them when asked to. */
export class CrmPageUpdateService {
  private timers = new Map<number, ReturnType<typeof setTimeout>>();
  /** The record each tab showed last; lost when the browser stops the background script. */
  private openRecords = new Map<number, string | undefined>();
  /** The newest check of each tab; the results of older ones are dropped. */
  private checks = new Map<number, symbol>();

  handleTabUrl(tabId: number, url: string) {
    const record = getLinkedInRecordFromUrl(url);
    const key = recordKey(record);
    // LinkedIn also changes the address without opening another record.
    if (this.openRecords.has(tabId) && this.openRecords.get(tabId) === key) return;

    this.openRecords.set(tabId, key);
    this.checks.delete(tabId);
    clearTimeout(this.timers.get(tabId));
    void setTabBadge(tabId, 0);
    void clearPageNotice(tabId);
    if (record) this.schedule(tabId, OPEN_DELAY);
  }

  handleTabRemoved(tabId: number) {
    clearTimeout(this.timers.get(tabId));
    this.timers.delete(tabId);
    this.openRecords.delete(tabId);
    this.checks.delete(tabId);
  }

  /** Compares the tab's record once its capture is stored. */
  handleCapture(tabId?: number) {
    if (tabId !== undefined) this.schedule(tabId, CAPTURE_DELAY);
  }

  async handleMessage(msg: any, sender: any) {
    const tabId: number | undefined = sender.tab?.id;

    if (msg.type === MessageType.CRM_NOTICE_UPDATE && tabId !== undefined) {
      await this.update(tabId, msg.update);
    }

    if (msg.type === MessageType.CRM_NOTICE_COMPARE && tabId !== undefined) {
      const { workspaceId, recordId } = msg.update as CrmPageUpdate;
      const query = new URLSearchParams({ compare: recordId });
      await browser.tabs.create({
        url: browser.runtime.getURL(`/app.html#/${workspaceId}?${query}`),
        openerTabId: tabId,
      });
    }

    if (msg.type === MessageType.CRM_RECORD_CHANGED) {
      const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
      if (tab?.id !== undefined && getLinkedInRecordFromUrl(tab.url)) this.schedule(tab.id, 0);
    }
  }

  private schedule(tabId: number, delay: number) {
    clearTimeout(this.timers.get(tabId));
    this.timers.set(
      tabId,
      setTimeout(() => {
        this.timers.delete(tabId);
        this.check(tabId).catch((error: unknown) => {
          // Nobody asked for the check, so its failure is not worth a message.
          console.error('Failed to compare a LinkedIn page with the CRM.', error);
          void clearPageNotice(tabId);
        });
      }, delay),
    );
  }

  private async getTabRecord(tabId: number) {
    const tab = await browser.tabs.get(tabId).catch(() => undefined);
    return getLinkedInRecordFromUrl(tab?.url);
  }

  private async check(tabId: number) {
    const check = Symbol('check');
    this.checks.set(tabId, check);

    const settings = await getCrmUpdateSettings();
    if (settings.mode === 'off' || (!settings.showBadge && !settings.notifyAvailable)) return;

    await auth.authStateReady();
    if (!auth.currentUser) return;

    const record = await this.getTabRecord(tabId);
    const capture = record && (await getCapture(record));
    if (!record || !capture || Date.now() - capturedAt(capture) > MAX_CAPTURE_AGE) return;

    if (settings.notifyAvailable) {
      void showPageNotice(tabId, {
        slot: 'record',
        state: 'checking',
        title: 'Comparing with your CRM…',
      });
    }

    const workspaceId = await getWorkspaceId();
    const suggestion = workspaceId ? await getSuggestion(capture, workspaceId) : undefined;
    if (this.checks.get(tabId) !== check) return;

    // Values that may be outdated are left to the notifications in the CRM.
    const changes = suggestion && !suggestion.isRecordNewer ? suggestion.changes : [];
    await setTabBadge(tabId, settings.showBadge ? changes.length : 0);

    if (!workspaceId || !suggestion || !changes.length || !settings.notifyAvailable) {
      await clearPageNotice(tabId);
      return;
    }

    await showPageNotice(tabId, {
      slot: 'record',
      state: 'available',
      title: `Update ${suggestion.name} in the CRM?`,
      changes,
      update: {
        record,
        workspaceId,
        recordId: suggestion.recordId,
        name: suggestion.name,
        signatures: changes.map(changeSignature),
      },
    });
  }

  /** Saves the changes the member saw, on top of what the CRM has now. */
  private async update(tabId: number, update: CrmPageUpdate) {
    const { record, workspaceId, name } = update;
    const fail = (text: string, needsComparison = false) =>
      showPageNotice(tabId, {
        slot: 'record',
        state: 'failed',
        title: `${name} was not updated`,
        text,
        update,
        needsComparison,
      });

    try {
      await auth.authStateReady();
      if (!auth.currentUser) return await fail('Sign in to the CRM, then try again.');

      const capture = await getCapture(record);
      const suggestion = capture && (await getSuggestion(capture, workspaceId));
      const signatures = new Set(update.signatures);
      const changes =
        suggestion?.allChanges.filter(
          (change) => !change.kept && signatures.has(changeSignature(change)),
        ) ?? [];

      if (suggestion?.isRecordNewer) {
        return await fail('The CRM record has just changed. Compare the values first.', true);
      }

      if (suggestion && changes.length) {
        await apolloClient.mutate({
          mutation: record.type === 'person' ? savePersonMutation : saveCompanyMutation,
          variables: { input: suggestion.createInput(changes.map(({ key }) => key)) },
          fetchPolicy: 'no-cache',
          context: workspaceContext(workspaceId),
        });
      }

      await showPageNotice(tabId, {
        slot: 'record',
        state: 'updated',
        title: changes.length ? `${name} was updated in the CRM` : `${name} is up to date`,
        changes,
      });

      if (recordKey(await this.getTabRecord(tabId)) === recordKey(record)) {
        await setTabBadge(tabId, 0);
      }
    } catch (error) {
      console.error('Failed to update a CRM record from a LinkedIn page.', error);
      const { reason } = getCrmSaveFailure(error);
      await fail(`${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`.replace(/\.\.$/, '.'));
    }
  }
}

export const crmPageUpdateService = new CrmPageUpdateService();
