import { ref, readonly, computed } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import { browser } from 'wxt/browser';
import { liveQuery } from 'dexie';
import ms from 'ms';
import { db } from '@/db/schema';
import { storageService } from '@/services/storage-service';
import type { Lead } from '@/types/lead/lead';
import type { Company } from '@/types/company/company';
import type { SearchSession, PersonasStorage } from '@/types/search/search';
import type { LeadPositionRelation } from '@/types/lead/lead-position-relation';
import type { CopyLeadSettings, BulkCopyLeadSettings } from '@/types/copy-lead-settings';

export type SessionData = {
  personas: PersonasStorage,
  lead_titles: Record<string, string>,
};

export type LocalData = {
  theme: 'light' | 'dark' | 'system',
  showHotkeys: boolean,
  copyLeadSettings: CopyLeadSettings,
  bulkCopyLeadSettings: BulkCopyLeadSettings,
  capturedEntitiesTTL?: number,
};

export type CustomStorageChange<T = unknown> = { oldValue: T, newValue: T };
export type LeadsMap = Record<string, Lead>;
export type CompaniesMap = Record<string, Company>;

const usePiniaDataStore = defineStore('data', () => {
  const leadsMap = ref<LeadsMap>({});
  const companiesMap = ref<CompaniesMap>({});
  const searchSessionsMap = ref<Record<string, SearchSession>>({});
  const leadPositionRelations = ref<LeadPositionRelation[]>([]);
  const personasStorage = ref<PersonasStorage>({ general: [], byCompany: {} });
  const leadTitles = ref<Record<string, string>>({});
  const copyLeadSettings = ref<CopyLeadSettings | null>(null);
  const bulkCopyLeadSettings = ref<LocalData['bulkCopyLeadSettings'] | null>(null);
  const capturedEntitiesTTL = ref<number>(90);
  const theme = ref<LocalData['theme']>('system');
  const showHotkeys = ref(true);
  const isLoaded = ref(false);

  // Sync Dexie to Vue refs
  liveQuery(() => db.leads.toArray()).subscribe((leads) => {
    const map: Record<string, Lead> = {};
    leads.forEach(l => map[l.entityUrn] = l);
    leadsMap.value = map;
  });

  liveQuery(() => db.companies.toArray()).subscribe((companies) => {
    const map: Record<string, Company> = {};
    companies.forEach(c => map[c.entityUrn] = c);
    companiesMap.value = map;
  });

  liveQuery(() => db.searchSessions.toArray()).subscribe((searchSessions) => {
    const map: Record<string, SearchSession> = {};
    searchSessions.forEach(searchSession => map[searchSession.id] = searchSession);
    searchSessionsMap.value = map;
  });

  liveQuery(() => db.leadPositionRelations.toArray()).subscribe((relations) => {
    leadPositionRelations.value = relations;
  });

  const cleanupOldData = async () => {
    if (capturedEntitiesTTL.value === -1) return;

    const threshold = Date.now() - ms(`${capturedEntitiesTTL.value}d`);

    const oldLeadUrns = await db.leads.where('updatedAt').below(threshold).primaryKeys();
    const oldCompaniesCount = await db.companies.where('updatedAt').below(threshold).delete();
    const oldSearchSessionsCount = await db.searchSessions.where('updatedAt').below(threshold).delete();

    if (oldLeadUrns.length > 0) {
      await db.transaction('rw', db.leads, db.leadPositionRelations, async () => {
        await db.leads.bulkDelete(oldLeadUrns);
        await db.leadPositionRelations.where('leadUrn').anyOf(oldLeadUrns).delete();
      });
    }

    if (oldLeadUrns.length > 0 || oldCompaniesCount > 0 || oldSearchSessionsCount > 0) {
      console.log(`Cleaned up ${oldLeadUrns.length} leads (and their relations), ${oldCompaniesCount} companies, and ${oldSearchSessionsCount} search sessions older than ${capturedEntitiesTTL.value} days.`);
    }
  };

  const loadData = async () => {
    const [session, local] = await Promise.all([
      storageService.getSession(['personas', 'lead_titles']),
      storageService.getLocal(['copyLeadSettings', 'bulkCopyLeadSettings', 'capturedEntitiesTTL', 'theme', 'showHotkeys']),
    ]);

    if (session.personas) personasStorage.value = session.personas;
    if (session.lead_titles) leadTitles.value = session.lead_titles;

    if (local.copyLeadSettings) {
      const actions = local.copyLeadSettings.actions as (CopyLeadSettings['actions'] & { generateSessionTitle?: boolean }) | undefined;
      if (actions && actions.generateLeadTitle === undefined && actions.generateSessionTitle !== undefined) {
        actions.generateLeadTitle = actions.generateSessionTitle;
        delete actions.generateSessionTitle;
        await storageService.setLocal({ copyLeadSettings: local.copyLeadSettings });
      }
      copyLeadSettings.value = local.copyLeadSettings;
    }
    if (local.bulkCopyLeadSettings) bulkCopyLeadSettings.value = local.bulkCopyLeadSettings;
    if (local.capturedEntitiesTTL !== undefined) capturedEntitiesTTL.value = local.capturedEntitiesTTL;
    if (local.theme) theme.value = local.theme;
    if (local.showHotkeys !== undefined) showHotkeys.value = local.showHotkeys;

    await cleanupOldData();

    isLoaded.value = true;
  };

  // Listen for changes and update partially
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'session') {
      if (changes.personas) {
        const { newValue } = changes.personas as CustomStorageChange<SessionData['personas']>;
        personasStorage.value = newValue || { general: [], byCompany: {} };
      }
      if (changes.lead_titles) {
        const { newValue } = changes.lead_titles as CustomStorageChange<SessionData['lead_titles']>;
        leadTitles.value = newValue || {};
      }
    }

    if (areaName === 'local') {
      if (changes.copyLeadSettings) {
        const { newValue } = changes.copyLeadSettings as CustomStorageChange<LocalData['copyLeadSettings']>;
        copyLeadSettings.value = newValue || null;
      }
      if (changes.bulkCopyLeadSettings) {
        const { newValue } = changes.bulkCopyLeadSettings as CustomStorageChange<LocalData['bulkCopyLeadSettings']>;
        bulkCopyLeadSettings.value = newValue || null;
      }
      if (changes.capturedEntitiesTTL) {
        const { newValue } = changes.capturedEntitiesTTL as CustomStorageChange<LocalData['capturedEntitiesTTL']>;
        capturedEntitiesTTL.value = newValue ?? 90;
      }
      if (changes.theme) {
        const { newValue } = changes.theme as CustomStorageChange<LocalData['theme']>;
        theme.value = newValue || 'system';
      }
      if (changes.showHotkeys) {
        const { newValue } = changes.showHotkeys as CustomStorageChange<LocalData['showHotkeys']>;
        showHotkeys.value = newValue ?? true;
      }
    }
  });

  const leadPositionRelationsMap = computed(() => {
    const map: Record<string, Record<number, string>> = {};
    leadPositionRelations.value.forEach(r => {
      map[r.leadUrn] = r.relations;
    });
    return map;
  });

  const setShowHotkeys = async (value: boolean) => {
    showHotkeys.value = value;
    await storageService.setLocal({ showHotkeys: value });
  };

  return {
    leadsMap,
    companiesMap,
    searchSessionsMap,
    leadPositionRelationsMap,
    personasStorage,
    leadTitles,
    copyLeadSettings,
    bulkCopyLeadSettings,
    capturedEntitiesTTL,
    theme,
    showHotkeys,
    isLoaded,
    loadData,
    setShowHotkeys,
  };
});

// Preserve the existing readonly-ref API for consumers while keeping Pinia as
// the single owner of shared state.
export const useDataStore = () => {
  const store = usePiniaDataStore();
  const state = storeToRefs(store);

  return {
    leadsMap: readonly(state.leadsMap),
    companiesMap: readonly(state.companiesMap),
    searchSessionsMap: readonly(state.searchSessionsMap),
    leadPositionRelationsMap: readonly(state.leadPositionRelationsMap),
    personasStorage: readonly(state.personasStorage),
    leadTitles: readonly(state.leadTitles),
    copyLeadSettings: readonly(state.copyLeadSettings),
    bulkCopyLeadSettings: readonly(state.bulkCopyLeadSettings),
    capturedEntitiesTTL: readonly(state.capturedEntitiesTTL),
    theme: readonly(state.theme),
    showHotkeys: readonly(state.showHotkeys),
    isLoaded: readonly(state.isLoaded),
    loadData: store.loadData,
    setShowHotkeys: store.setShowHotkeys,
  };
};
