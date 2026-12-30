<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { useHotkey } from 'vuetify';
import { companySummary } from '@/helpers/crm-company-relationship-helper';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { toWorkspaceSettingsRoute } from '@/composables/crm/useCrmSettingsWorkspace';
import { ALL_COMPANIES_QUERY } from '@/composables/crm/useCrmCompaniesList';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

const router = useRouter();
const { workspaceId, toWorkspaceRoute } = useCrmWorkspaceRoute();
const open = ref(false);
const search = ref('');
const { records: people } = useCrmPeople();
const { records: companies } = useCrmCompanies();

interface Page {
  title: string;
  subtitle: string;
  prependIcon?: string;
  to: RouteLocationRaw;
  hotkey?: string;
}

const pageDefinitions = computed<Page[]>(() => [
  {
    title: 'Home',
    subtitle: 'CRM overview',
    prependIcon: 'mdi-home-outline',
    to: toWorkspaceRoute('crm-home'),
    hotkey: 'g-h',
  },
  {
    title: 'People',
    subtitle: 'Browse saved people',
    prependIcon: 'mdi-account-multiple-outline',
    to: toWorkspaceRoute('crm-people'),
    hotkey: 'g-p',
  },
  {
    title: 'Companies',
    subtitle: 'Browse saved companies',
    prependIcon: 'mdi-domain',
    to: toWorkspaceRoute('crm-companies'),
    hotkey: 'g-c',
  },
  {
    title: 'Tasks',
    subtitle: 'Follow-ups and reminders',
    prependIcon: 'mdi-check-circle-outline',
    to: toWorkspaceRoute('crm-tasks'),
    hotkey: 'g-t',
  },
  {
    title: 'Calendar',
    subtitle: 'Workspace calendar',
    prependIcon: 'mdi-calendar-month-outline',
    to: toWorkspaceRoute('crm-calendar'),
  },
  {
    title: 'Actions',
    subtitle: 'CRM actions and signals',
    prependIcon: 'mdi-lightning-bolt-outline',
    to: toWorkspaceRoute('crm-actions'),
  },
  {
    title: 'Deals',
    subtitle: 'Revenue pipeline',
    prependIcon: 'mdi-handshake-outline',
    to: toWorkspaceRoute('crm-deals'),
    hotkey: 'g-d',
  },
  {
    title: 'Activity',
    subtitle: 'Recent CRM activity',
    prependIcon: 'mdi-timeline-text-outline',
    to: toWorkspaceRoute('crm-activity'),
    hotkey: 'g-a',
  },
  {
    title: 'Tags',
    subtitle: 'Manage tags and tag groups',
    prependIcon: 'mdi-tag-multiple-outline',
    to: toWorkspaceSettingsRoute(workspaceId.value, 'crm-settings-tags'),
    hotkey: 'g-o',
  },
  {
    title: 'Captured data',
    subtitle: 'Leads and companies captured from LinkedIn',
    prependIcon: 'mdi-database-outline',
    to: { name: 'captured-data-leads' },
  },
  {
    title: 'Copy',
    subtitle: 'What is copied from leads and companies',
    prependIcon: 'mdi-content-copy',
    to: { name: 'crm-settings-copy' },
  },
  {
    title: 'CRM Data Sync',
    subtitle: 'Workspace and connection request updates',
    prependIcon: 'mdi-cloud-sync-outline',
    to: { name: 'crm-settings-crm-sync' },
  },
  {
    title: 'AI',
    subtitle: 'Configure CRM AI tools',
    prependIcon: 'mdi-creation-outline',
    to: { name: 'crm-settings-ai' },
  },
  {
    title: 'Integrations',
    subtitle: 'Connected tools',
    prependIcon: 'mdi-power-plug-outline',
    to: { name: 'crm-settings-integrations' },
  },
  {
    title: 'Plugins',
    subtitle: 'CRM extensions',
    prependIcon: 'mdi-puzzle-outline',
    to: { name: 'crm-settings-plugins' },
  },
]);

const pages = computed(() =>
  pageDefinitions.value.map((item) => ({ ...item, value: `page:${item.title}` })),
);

const items = computed(() => {
  const term = search.value.trim().toLowerCase();
  const matches = (title: string, subtitle: string) =>
    !term || `${title} ${subtitle}`.toLowerCase().includes(term);

  const pageItems = pages.value
    .filter((item) => matches(item.title, item.subtitle))
    .map(({ to, ...item }) => ({
      ...item,
      subtitle: `Page · ${item.subtitle}`,
      onClick: () => selectResult(to),
    }));

  const personItems = people.value
    .map((person) => {
      const title =
        [person.firstName, person.lastName].filter(Boolean).join(' ') ||
        person.publicIdentifier ||
        'Unnamed person';
      const detail =
        [person.currentTitle || person.headline, companySummary(person)]
          .filter(Boolean)
          .join(' · ') || 'Saved person';
      return {
        title,
        subtitle: `Person · ${detail}`,
        prependIcon: 'mdi-account-outline',
        to: toWorkspaceRoute('crm-people'),
        value: `person:${person.id}`,
      };
    })
    .filter((item) => matches(item.title, item.subtitle))
    .map((item) => ({ ...item, onClick: () => selectResult(item.to) }));

  // Background companies are found by searching, after the ones in the list.
  const listedCompanies = companies.value.filter((company) => company.isTracked);
  const backgroundCompanies = term ? companies.value.filter((company) => !company.isTracked) : [];

  const companyItems = [...listedCompanies, ...backgroundCompanies]
    .map((company) => ({
      title: company.name,
      subtitle: `Company · ${[company.industry, company.location].filter(Boolean).join(' · ') || (company.isTracked ? 'Saved company' : 'Background company')}`,
      prependIcon: 'mdi-domain',
      to: toWorkspaceRoute(
        company.isTracked ? 'crm-companies' : { name: 'crm-companies', query: ALL_COMPANIES_QUERY },
      ),
      value: `company:${company.id}`,
      otherNames: (company.alsoKnownAs ?? []).join(' '),
    }))
    .filter((item) => matches(item.title, `${item.subtitle} ${item.otherNames}`))
    .map(({ otherNames: _otherNames, ...item }) => ({
      ...item,
      onClick: () => selectResult(item.to),
    }));

  return [...pageItems, ...personItems, ...companyItems].slice(0, 50);
});

function selectResult(to: RouteLocationRaw) {
  open.value = false;
  search.value = '';
  void router.push(to);
}

for (const { title, hotkey } of pageDefinitions.value) {
  if (!hotkey) continue;
  useHotkey(hotkey, () => {
    const page = pageDefinitions.value.find((item) => item.title === title);
    if (page) void router.push(page.to);
  });
}

function openPalette() {
  open.value = true;
}

function getItemHotkey(item: unknown): string | undefined {
  if (!item || typeof item !== 'object' || !('hotkey' in item)) return undefined;
  return typeof item.hotkey === 'string' ? item.hotkey : undefined;
}

defineExpose({ openPalette });
</script>

<template>
  <VCommandPalette
    v-model="open"
    v-model:search="search"
    :items="items"
    hotkey="cmd+k"
    placeholder="Search pages, people, and companies…"
    no-data-text="No matching pages or records."
    max-width="640"
    :scrim="$vuetify.theme.current.dark ? undefined : 'rgba(10, 18, 32, 0.48)'"
    class="command-palette"
    :list-props="{ maxHeight: 440 }"
  >
    <template #item="{ props, item }">
      <v-list-item v-bind="props" class="command-palette-item">
        <template v-if="getItemHotkey(item)" #append>
          <v-hotkey :keys="getItemHotkey(item) || ''" display-mode="icon" platform="auto" />
        </template>
      </v-list-item>
    </template>
    <template #append>
      <v-divider />
      <div
        class="d-flex justify-end justify-items-center ga-4 px-5 py-3 text-body-small text-medium-emphasis"
      >
        <span>
          <v-hotkey keys="arrowup" display-mode="symbol" platform="auto" />
          <v-hotkey keys="arrowdown" display-mode="symbol" platform="auto" />
          to navigate
        </span>
        <span>
          <v-hotkey keys="enter" display-mode="symbol" platform="auto" />
          to open
        </span>
        <span>
          <v-hotkey keys="escape" display-mode="symbol" platform="auto" />
          to close
        </span>
        <span>
          <v-hotkey keys="cmd+k" display-mode="symbol" platform="auto" />
          to open
        </span>
      </div>
    </template>
  </VCommandPalette>
</template>

<style scoped>
:deep(.v-command-palette) {
  overflow: hidden;
  border-radius: 16px;
}
.command-palette-item {
  scroll-margin-block: 56px;
}
</style>
