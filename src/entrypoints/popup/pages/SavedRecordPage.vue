<script lang="ts" setup>
import { computed } from 'vue';
import { useCrmCompanySavedStatus } from '@/composables/crm/useCrmCompanies';
import { useCrmPersonStatus } from '@/composables/crm/useCrmPeople';
import { getRelativeTime } from '@/helpers/date-helper';
import { sanitizeText } from '@/helpers/text-helper';
import { getUrlLabel } from '@/helpers/url-helpers';
import AppAvatar from '@/components/ui/AppAvatar.vue';
import IconIndustry from '@/components/icons/IconIndustry.vue';
import { getMissingInfoText, type RecentRecord } from '@/entrypoints/popup/helpers/recent-records';

/** A saved record whose LinkedIn page was not captured, so there is nothing to update from. */
const props = defineProps<{
  record: RecentRecord;
}>();

const isCompany = computed(() => props.record.kind === 'company');

const personStatus = useCrmPersonStatus(
  computed(() => props.record.personIds ?? {}),
  computed(() => !isCompany.value),
);
const companyStatus = useCrmCompanySavedStatus(
  computed(() => props.record.companyUrn),
  computed(() => isCompany.value && !!props.record.companyUrn),
);

const loading = computed(() => personStatus.loading.value || companyStatus.loading.value);
const error = computed(() => personStatus.error.value ?? companyStatus.error.value);

const rows = computed(() => {
  const person = personStatus.record.value;
  const company = companyStatus.record.value;

  return [
    { label: 'Headline', value: person?.headline },
    { label: 'Location', value: person?.location ?? company?.location },
    { label: 'Languages', value: person?.languages?.join(', ') },
    { label: 'Skills', value: person?.skills?.slice(0, 5).join(', ') },
    { label: 'Industry', value: company?.industry },
    { label: 'Company size', value: company?.employeeCountRange },
    { label: 'Company type', value: company?.companyType },
    { label: 'Headquarters', value: company?.headquarters },
    { label: 'Website', value: company?.website },
  ].filter((row) => row.value);
});

const about = computed(() =>
  sanitizeText(personStatus.record.value?.summary || companyStatus.record.value?.description || ''),
);

const pageKind = computed(() => (isCompany.value ? 'company' : 'profile'));
</script>

<template>
  <div class="saved-record">
    <div class="saved-header">
      <AppAvatar :src="record.imageUrl" :shape="isCompany ? 'square' : 'circle'" size="md">
        <template v-if="isCompany" #placeholder>
          <IconIndustry :size="24" />
        </template>
      </AppAvatar>

      <div class="saved-title">
        <h1>{{ record.name }}</h1>
        <p v-if="record.details">{{ record.details }}</p>
        <p class="saved-date">In your CRM · updated {{ getRelativeTime(record.updatedAt) }}</p>
      </div>
    </div>

    <section class="linkedin-suggestion">
      <p v-if="record.missingInfo?.length" class="missing-info">
        {{ getMissingInfoText(record) }}
      </p>

      <template v-if="record.links?.salesNavigator">
        <p>
          To check for changes, open this {{ pageKind }} in Sales Navigator, then open this popup
          there.
        </p>

        <a
          class="linkedin-link"
          :href="record.links.salesNavigator"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open in Sales Navigator <span aria-hidden="true">↗</span>
        </a>

        <span class="linkedin-url">{{ getUrlLabel(record.links.salesNavigator) }}</span>
      </template>

      <template v-else-if="record.links?.linkedin">
        <p>
          No Sales Navigator link is saved. Changes can only be checked there, but you can view the
          public {{ pageKind }}.
        </p>

        <a
          class="linkedin-link"
          :href="record.links.linkedin"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open on LinkedIn <span aria-hidden="true">↗</span>
        </a>

        <span class="linkedin-url">{{ getUrlLabel(record.links.linkedin) }}</span>
      </template>

      <p v-else>No LinkedIn link is saved for this {{ pageKind }}.</p>
    </section>

    <p v-if="loading" class="saved-message" role="status">Loading saved details...</p>

    <p v-else-if="error" class="saved-message error" role="alert">
      Could not load saved details. {{ error.message }}
    </p>

    <template v-else>
      <dl v-if="rows.length" class="saved-details">
        <div v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>

      <section v-if="about" class="saved-about">
        <h2>{{ isCompany ? 'Description' : 'Summary' }}</h2>
        <p>{{ about }}</p>
      </section>
    </template>
  </div>
</template>

<style scoped>
.saved-record {
  padding: var(--popup-space-4);
}

.saved-header {
  display: flex;
  align-items: center;
  gap: var(--popup-space-3);
}

.saved-title {
  min-width: 0;
}

.saved-title h1 {
  margin: 0;
  color: #1e293b;
  font-size: 1.1rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.saved-title p {
  margin: 2px 0 0;
  color: #475569;
  font-size: 0.85rem;
  line-height: 1.35;
}

.saved-title .saved-date {
  color: #64748b;
  font-size: 0.75rem;
}

.linkedin-suggestion {
  margin: var(--popup-space-4) 0;
  padding: var(--popup-space-3);
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #f8fafc;
}

.linkedin-suggestion p {
  margin: 0;
  color: #475569;
  font-size: 0.85rem;
}

.linkedin-suggestion .missing-info {
  margin-bottom: var(--popup-space-1);
  color: #875900;
  font-weight: 600;
}

.linkedin-link {
  display: inline-block;
  margin-top: var(--popup-space-3);
  padding: 8px 14px;
  border-radius: 6px;
  background: #0a66c2;
  color: #fff;
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
}

.linkedin-link:hover {
  background: #004182;
}

.linkedin-link:focus-visible {
  outline-color: #0a66c2;
}

.linkedin-url {
  display: block;
  margin-top: var(--popup-space-2);
  color: #64748b;
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}

.saved-message {
  margin: 0;
  color: #64748b;
  font-size: 0.85rem;
}

.saved-message.error {
  color: #b42318;
}

.saved-details {
  margin: 0;
  font-size: 0.85rem;
}

.saved-details div {
  display: flex;
  gap: var(--popup-space-3);
  padding: 5px 0;
}

.saved-details dt {
  flex: 0 0 104px;
  color: #64748b;
}

.saved-details dd {
  min-width: 0;
  margin: 0;
  color: #1e293b;
  overflow-wrap: anywhere;
}

.saved-about h2 {
  margin: var(--popup-space-4) 0 var(--popup-space-1);
  color: #1e293b;
  font-size: 0.9rem;
}

.saved-about p {
  margin: 0;
  color: #475569;
  font-size: 0.85rem;
  white-space: pre-wrap;
}
</style>
