import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import saveCompanySource from '@/graphql/operations/save-crm-company.graphql?raw';
import savePersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import { CRM_DISMISSED_CHANGES_KEY } from '@/constants/workspace';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { apolloClient } from '@/graphql/client';
import { workspaceContext } from '@/graphql/workspace-context';
import {
  changeSignature,
  getCompanySuggestions,
  getPersonSuggestions,
  type CrmRecordSuggestion,
  type DismissedChanges,
} from '@/helpers/crm-record-suggestions-helper';
import type { CrmChange } from '@/helpers/crm-changes-helper';
import { createSavePacer, getCrmSaveFailure } from '@/helpers/crm-sync-helper';
import { storageService } from '@/services/storage-service';
import { useDataStore } from '@/store/data-store';
import type { CrmCompany, CrmPerson } from '@/types/crm/data';

/** A suggestion as the drawer shows it. */
export type CrmRecordUpdate = Omit<CrmRecordSuggestion<unknown>, 'createInput'> & {
  isUpdating: boolean;
  /** Why the last try failed. */
  reason?: string;
};

export interface CrmRecordUpdates {
  /** Records with changes that wait for the member. */
  items: CrmRecordUpdate[];
  /** Records with dismissed changes. */
  dismissedItems: CrmRecordUpdate[];
  /** Saves the notable changes of each record. */
  update: (recordIds: string[]) => Promise<void>;
  /** Saves the changes picked in the comparison of one record. */
  updateSelected: (recordId: string, changeKeys: string[]) => Promise<void>;
  /** Resolves to a function that takes the dismissal back. */
  dismiss: (recordId: string) => Promise<() => Promise<void>>;
  /** Brings the dismissed changes of a record back. */
  restore: (recordId: string) => Promise<void>;
}

/** The changes a member agreed to, as they saw them. */
interface ApprovedUpdate {
  changes: CrmChange[];
  isRecordNewer: boolean;
}

const waitForNextSave = createSavePacer();
let saveQueue = Promise.resolve();

/** Dismissed changes of the records in this browser; record IDs are unique across workspaces. */
const dismissed = ref<DismissedChanges>({});
const isDismissedLoaded = ref(false);

async function loadDismissed() {
  const local = await storageService.getLocal(CRM_DISMISSED_CHANGES_KEY);
  dismissed.value = local[CRM_DISMISSED_CHANGES_KEY] ?? {};
  isDismissedLoaded.value = true;
}

/** Changes what is dismissed of one record, on top of what other tabs stored. */
async function changeDismissed(
  recordId: string,
  change: (signatures: readonly string[]) => readonly string[],
) {
  await loadDismissed();

  const { [recordId]: signatures = [], ...others } = dismissed.value;
  const changed = change(signatures);
  const next = changed.length ? { ...others, [recordId]: changed } : others;

  await storageService.setLocal({ [CRM_DISMISSED_CHANGES_KEY]: next });
  dismissed.value = next;
}

const removeDismissed = (recordId: string, changes: readonly CrmChange[]) => {
  const removed = new Set(changes.map(changeSignature));
  return changeDismissed(recordId, (signatures) =>
    signatures.filter((signature) => !removed.has(signature)),
  );
};

interface RecordSource<Input> {
  workspaceId: () => string | undefined;
  mutation: DocumentNode;
  suggestions: () => CrmRecordSuggestion<Input>[];
  /** Loads the records again and compares with what is in the CRM now. */
  reload: () => Promise<CrmRecordSuggestion<Input>[]>;
}

function useRecordUpdates<Input>({
  workspaceId,
  mutation,
  suggestions,
  reload,
}: RecordSource<Input>) {
  const updatingIds = ref(new Set<string>());
  /** Saved, while the loaded records do not show it yet. */
  const savedIds = ref(new Set<string>());
  const failures = ref(new Map<string, string>());

  watch(workspaceId, () => failures.value.clear());

  const records = computed<CrmRecordUpdate[]>(() =>
    suggestions()
      .filter(({ recordId }) => !savedIds.value.has(recordId))
      .map(({ createInput: _, ...suggestion }) => ({
        ...suggestion,
        isUpdating: updatingIds.value.has(suggestion.recordId),
        reason: failures.value.get(suggestion.recordId),
      })),
  );

  const items = computed(() => records.value.filter(({ changes }) => changes.length > 0));
  const dismissedItems = computed(() =>
    records.value.filter(({ dismissedChanges }) => dismissedChanges.length > 0),
  );

  const saveAll = async (approved: Map<string, ApprovedUpdate>, workspace: string) => {
    const ids = [...approved.keys()];
    let current: CrmRecordSuggestion<Input>[];

    try {
      // The page may have been open for long, and a save must not undo what others did meanwhile.
      current = await reload();
    } catch (error) {
      const { reason } = getCrmSaveFailure(error);
      ids.forEach((id) => failures.value.set(id, reason));
      return;
    }
    // The records now belong to another workspace.
    if (workspaceId() !== workspace) return;

    const byId = new Map(current.map((suggestion) => [suggestion.recordId, suggestion]));

    for (const [index, id] of ids.entries()) {
      const suggestion = byId.get(id);
      const seen = approved.get(id)!;
      const signatures = new Set(seen.changes.map(changeSignature));
      const keys = suggestion?.allChanges
        .filter((change) => !change.kept && signatures.has(changeSignature(change)))
        .map(({ key }) => key);

      const wasJustChanged = suggestion?.isRecordNewer && !seen.isRecordNewer;
      if (!suggestion || !keys?.length || wasJustChanged) {
        if (suggestion) failures.value.set(id, 'the CRM record has just changed, check it again');
        updatingIds.value.delete(id);
        continue;
      }

      try {
        await waitForNextSave();
        await apolloClient.mutate({
          mutation,
          variables: { input: suggestion.createInput(keys) },
          fetchPolicy: 'no-cache',
          context: workspaceContext(workspace),
        });
        savedIds.value.add(id);
      } catch (error) {
        console.error('Failed to update a CRM record from captured data.', error);
        const { reason, stopsAll } = getCrmSaveFailure(error);
        if (stopsAll) {
          ids.slice(index).forEach((unsaved) => failures.value.set(unsaved, reason));
          break;
        }
        failures.value.set(id, reason);
      }
      updatingIds.value.delete(id);
    }

    if (workspaceId() === workspace) {
      // The saves went through; the list catches up with the next load.
      await reload().catch(() => undefined);
    }
  };

  const save = async (approved: Map<string, ApprovedUpdate>) => {
    const workspace = workspaceId();
    if (!workspace || !approved.size) return;

    for (const id of approved.keys()) {
      updatingIds.value.add(id);
      failures.value.delete(id);
    }

    // One at a time, so all updates together keep the pace.
    const run = saveQueue.then(async () => {
      try {
        await saveAll(approved, workspace);
      } finally {
        for (const id of approved.keys()) {
          updatingIds.value.delete(id);
          savedIds.value.delete(id);
        }
      }
    });
    saveQueue = run.catch(() => undefined);
    await run;
  };

  const update = (recordIds: string[]) =>
    save(
      new Map(
        items.value
          .filter(({ recordId, isUpdating }) => !isUpdating && recordIds.includes(recordId))
          .map(({ recordId, changes, isRecordNewer }) => [recordId, { changes, isRecordNewer }]),
      ),
    );

  const updateSelected = async (recordId: string, changeKeys: string[]) => {
    const item = items.value.find((candidate) => candidate.recordId === recordId);
    if (!item || item.isUpdating) return;

    const changes = item.allChanges.filter(({ key }) => changeKeys.includes(key));
    await save(new Map([[recordId, { changes, isRecordNewer: item.isRecordNewer }]]));
  };

  const dismiss = async (recordId: string) => {
    const changes = items.value.find((item) => item.recordId === recordId)?.changes ?? [];
    await changeDismissed(recordId, (signatures) => [
      ...new Set([...signatures, ...changes.map(changeSignature)]),
    ]);
    return () => removeDismissed(recordId, changes);
  };

  const restore = async (recordId: string) => {
    const item = dismissedItems.value.find((candidate) => candidate.recordId === recordId);
    if (item) await removeDismissed(recordId, item.dismissedChanges);
  };

  return computed<CrmRecordUpdates>(() => ({
    items: items.value,
    dismissedItems: dismissedItems.value,
    update,
    updateSelected,
    dismiss,
    restore,
  }));
}

/** Leads and companies captured in this browser that show something new about saved records. */
export function useCrmRecordUpdates(workspaceId: MaybeRefOrGetter<string | undefined>) {
  const { leadsMap, companiesMap, leadPositionRelationsMap, connectionRequests } = useDataStore();
  const getWorkspaceId = () => toValue(workspaceId);
  const isEnabled = () => !!getWorkspaceId();

  // Both share their queries with the other CRM pages.
  const people = useCrmPeople(isEnabled);
  const companies = useCrmCompanies(isEnabled);

  loadDismissed().catch((error) => {
    console.error('Failed to read dismissed changes.', error);
    isDismissedLoaded.value = true;
  });

  const comparePeople = (records: readonly CrmPerson[]) =>
    getPersonSuggestions(
      records,
      Object.values(leadsMap.value),
      { relations: leadPositionRelationsMap.value, companies: companiesMap.value },
      connectionRequests.value,
      dismissed.value,
    );
  const compareCompanies = (records: readonly CrmCompany[]) =>
    getCompanySuggestions(records, Object.values(companiesMap.value), dismissed.value);

  const isReady = computed(() => isEnabled() && isDismissedLoaded.value);
  const personSuggestions = computed(() =>
    isReady.value ? comparePeople(people.records.value) : [],
  );
  const companySuggestions = computed(() =>
    isReady.value ? compareCompanies(companies.records.value) : [],
  );

  const personUpdates = useRecordUpdates({
    workspaceId: getWorkspaceId,
    mutation: gql(savePersonSource) as DocumentNode,
    suggestions: () => personSuggestions.value,
    reload: async () => comparePeople((await people.refetch())?.result?.people ?? []),
  });
  const companyUpdates = useRecordUpdates({
    workspaceId: getWorkspaceId,
    mutation: gql(saveCompanySource) as DocumentNode,
    suggestions: () => companySuggestions.value,
    reload: async () => compareCompanies((await companies.refetch())?.result?.companies ?? []),
  });

  /** What needs the member. Doubtful changes are listed, but do not call for attention. */
  const attentionCount = computed(
    () =>
      [...personUpdates.value.items, ...companyUpdates.value.items].filter(
        ({ isUpdating, isRecordNewer }) => !isUpdating && !isRecordNewer,
      ).length,
  );

  return { personUpdates, companyUpdates, attentionCount };
}
