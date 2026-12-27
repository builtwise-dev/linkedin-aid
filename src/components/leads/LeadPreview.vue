<script lang="ts" setup>
import { ref, computed } from 'vue';
import { useDataStore } from '@/store/data-store';
import { getEffectivePositions, getLeadAvatarUrl } from '@/helpers/lead-helper';
import { leadEducations, leadLanguages } from '@/helpers/crm-person-helper';
import {
  formatConnectionDegree,
  formatConnectionStatus,
  formatMonth,
  formatVolunteerExperience,
  getLeadDetails,
} from '@/helpers/person-details-helper';
import { useCopyLead } from '@/composables/useCopyLead';
import { sanitizeText } from '@/helpers/text-helper';
import { getRelativeTime } from '@/helpers/date-helper';
import AppCopyButton from '@/components/ui/AppCopyButton.vue';
import AppAvatar from '@/components/ui/AppAvatar.vue';
import CopyLeadModal from '@/components/modals/CopyLeadModal.vue';
import type { OptionalDeepReadonly } from '@/types/common';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Position } from '@/types/linkedin/lead/salesApiProfiles';

interface Props {
  lead: OptionalDeepReadonly<Lead>;
}
const props = defineProps<Props>();
const { leadPositionRelationsMap, companiesMap } = useDataStore();

const { leadTitle, isTitleCopied, copyLeadTitle } = useCopyLead(props.lead);

const effectivePositions = computed(() => {
  if (props.lead.main?.positions) {
    return getEffectivePositions(props.lead.entityUrn, props.lead.main.positions as any[], leadPositionRelationsMap.value, companiesMap.value);
  }
  return props.lead.searchResult?.currentPositions || [];
});

const primaryPosition = computed(() => {
  const current = effectivePositions.value.filter(p => p.current);
  if (current.length === 0) return effectivePositions.value[0];
  const manual = current.find(p => (p as any).isManuallyLinked);
  return manual || current[0];
});

const details = computed(() => getLeadDetails(props.lead));

/** `1st, Connected`; the status alone when LinkedIn shows no degree. */
const connectionText = computed(() =>
  [
    formatConnectionDegree(details.value.connectionDegree),
    formatConnectionStatus(details.value.connectionStatus),
  ]
    .filter(Boolean)
    .join(', '),
);

/** `1,152 (1 mutual)`, or only the count LinkedIn shows. */
const connectionCounts = computed(() => {
  const { linkedInConnections: total, sharedConnections: shared } = details.value;
  const mutual = shared ? `${shared.toLocaleString('en')} mutual` : '';
  if (total === undefined) return mutual;

  return [total.toLocaleString('en'), mutual && `(${mutual})`].filter(Boolean).join(' ');
});

const languages = computed(() => leadLanguages(props.lead)?.join(', ') ?? '');

const badges = computed(() => {
  const memberBadges = props.lead.extra?.memberBadges;

  return [
    memberBadges?.jobSeeker && 'Open to work',
    memberBadges?.openLink && 'Open profile',
    memberBadges?.premium && 'Premium',
  ]
    .filter(Boolean)
    .join(', ');
});

const pastPositions = computed(() =>
  ((props.lead.main?.positions ? effectivePositions.value : []) as Position[])
    .filter((position) => !position.current)
    .map((position) => ({
      id: position.posId,
      text: [position.title, position.companyName].filter(Boolean).join(' at ') || 'Untitled job',
      period: [
        formatMonth(position.startedOn?.year, position.startedOn?.month),
        formatMonth(position.endedOn?.year, position.endedOn?.month),
      ]
        .filter(Boolean)
        .join(' – '),
    })),
);

const educations = computed(() =>
  (leadEducations(props.lead) ?? [])
    .map((education) => ({
      id: education.linkedinEducationId,
      school: education.schoolName ?? '',
      study: [education.degree, ...(education.fieldsOfStudy ?? [])].filter(Boolean).join(', '),
    }))
    .filter((education) => education.school || education.study),
);

const volunteering = computed(() => formatVolunteerExperience(details.value.volunteerExperience));

const showCopyModal = ref(false);

const avatarUrl = computed(() => getLeadAvatarUrl(props.lead));

const getInsightContent = (insight: any) => {
  const activity = insight.activityUnion;
  const date = insight.createdAt ? getRelativeTime(insight.createdAt) : '';

  if (activity.postActivity) {
    const post = activity.postActivity;
    if (post.rootActivity) {
      return {
        type: 'Reshared Post',
        text: post.message?.text || post.rootActivity.message?.text || 'Reshared content',
        url: post.activityUrl,
        date
      };
    }
    return {
      type: 'Post',
      text: post.message?.text || 'Post content',
      url: post.activityUrl,
      date
    };
  } else if (activity.commentActivity) {
    return {
      type: 'Comment',
      text: activity.commentActivity.commentary?.text || 'Comment content',
      url: activity.commentActivity.activityUrl,
      date
    };
  }
  return { type: 'Activity', text: 'Unknown activity', date };
};

function copyLeadInfo() {
  showCopyModal.value = true;
}
</script>

<template>
  <div class="lead-info">
    <div class="header">
      <AppAvatar
        :src="avatarUrl"
        :alt="`${lead.main?.firstName || lead.searchResult?.firstName} ${lead.main?.lastName || lead.searchResult?.lastName}`"
        size="md"
      />
      <div class="header-info">
        <h3>{{ lead.main?.firstName || lead.searchResult?.firstName }} {{ lead.main?.lastName || lead.searchResult?.lastName }}</h3>
        <div v-if="primaryPosition?.title" class="header-position">{{ primaryPosition.title }}</div>
        <div v-else class="header-position no-role">No current role listed</div>
      </div>
      <div class="header-actions">
        <AppCopyButton
          v-if="leadTitle"
          :label="isTitleCopied ? 'Copied!' : 'Title'"
          @click="copyLeadTitle"
        />
        <AppCopyButton primary @click="copyLeadInfo" />
      </div>
    </div>

    <div class="info-row">
      <strong>Headline:</strong> {{ lead.main?.headline }}
    </div>
    <div class="info-row">
      <strong>Company:</strong> {{ primaryPosition?.companyName || 'N/A' }}
    </div>
    <div class="info-row">
      <strong>Location:</strong> {{ lead.main?.location || lead.searchResult?.geoRegion }}
    </div>

    <div v-if="connectionText" class="info-row">
      <strong>Connection:</strong> {{ connectionText }}
    </div>

    <div v-if="connectionCounts" class="info-row">
      <strong>Connections:</strong> {{ connectionCounts }}
    </div>

    <div v-if="languages" class="info-row">
      <strong>Languages:</strong> {{ languages }}
    </div>

    <div v-if="badges" class="info-row">
      <strong>Badges:</strong> {{ badges }}
    </div>

    <div v-if="lead.main?.summary || lead.searchResult?.summary" class="summary">
      <h4>Summary</h4>
      <p class="summary-text">{{ sanitizeText(lead.main?.summary || lead.searchResult?.summary || '') }}</p>
    </div>

    <div v-if="lead.main?.defaultPosition?.description" class="summary">
      <h4>
        Job Description
        <span v-if="lead.main?.defaultPosition?.location" class="sub-info">
          &middot; {{ lead.main.defaultPosition.location }}
        </span>
      </h4>
      <p class="summary-text">{{ sanitizeText(lead.main.defaultPosition.description) }}</p>
    </div>

    <div v-if="pastPositions.length" class="history">
      <h4>Past Jobs</h4>
      <ul>
        <li v-for="position in pastPositions" :key="position.id">
          {{ position.text }}
          <span v-if="position.period" class="history-detail">{{ position.period }}</span>
        </li>
      </ul>
    </div>

    <div v-if="educations.length" class="history">
      <h4>Education</h4>
      <ul>
        <li v-for="education in educations" :key="education.id">
          {{ education.school || education.study }}
          <span v-if="education.school && education.study" class="history-detail">
            {{ education.study }}
          </span>
        </li>
      </ul>
    </div>

    <div v-if="volunteering.length" class="history">
      <h4>Volunteering</h4>
      <ul>
        <li v-for="(text, index) in volunteering" :key="index">{{ text }}</li>
      </ul>
    </div>

    <div v-if="lead.extra?.skills?.length" class="skills">
      <h4>Top Skills</h4>
      <div class="skill-tags">
        <span v-for="skill in lead.extra.skills.slice(0, 5)" :key="skill.name" class="skill-tag">
          {{ skill.name }}
          <template v-if="skill.numOfEndorsement">&middot; {{ skill.numOfEndorsement }}</template>
        </span>
      </div>
    </div>

    <div v-if="lead.insights?.elements?.length" class="insights">
      <h4>Recent Activity</h4>
      <ul>
        <li v-for="insight in lead.insights.elements.slice(0, 5)" :key="insight.insightId">
          <div class="insight-header">
            <div class="insight-header-left">
              <span class="insight-type">{{ getInsightContent(insight).type }}</span>
              <span>&middot;</span>
              <span class="insight-date">{{ getInsightContent(insight).date }}</span>
            </div>
            <a v-if="getInsightContent(insight).url"
               :href="getInsightContent(insight).url"
               target="_blank"
               class="insight-link">View</a>
          </div>
          <span class="insight-text">{{ sanitizeText(getInsightContent(insight).text) }}</span>
        </li>
      </ul>
    </div>

    <CopyLeadModal
      v-model:show="showCopyModal"
      :lead="lead"
    />
  </div>
</template>

<style scoped>
.lead-info {
  padding: 12px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #ffffff;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.header {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  gap: 10px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  flex-shrink: 0;
}

.header-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.header-position {
  font-size: 0.9em;
  color: #333;
  font-weight: 500;
  line-height: 1.2;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.no-role {
  color: #999;
  font-style: italic;
}

.lead-info h3 {
  margin: 0;
  font-size: 1.15em;
  color: #0a66c2;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lead-info h4 {
  margin-top: 15px;
  margin-bottom: 8px;
  font-size: 0.95em;
  border-bottom: 1px solid #eee;
  padding-bottom: 4px;
}

.info-row {
  margin-bottom: 6px;
  font-size: 0.9em;
  line-height: 1.4;
}

.sub-info {
  font-size: 0.85em;
  font-weight: normal;
  color: #666;
}

.skill-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.skill-tag {
  background-color: #f3f6f8;
  color: rgba(0,0,0,0.6);
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.8em;
}

.summary-text {
  margin: 4px 0 0 0;
  font-size: 0.85em;
  line-height: 1.4;
  color: #555;
  white-space: pre-wrap;
  overflow: hidden;
}

.history ul {
  list-style-type: none;
  margin: 0;
  padding-left: 0;
  font-size: 0.85em;
  line-height: 1.4;
}

.history li {
  margin-bottom: 6px;
}

.history-detail {
  display: block;
  color: #666;
}

.insights ul {
  list-style-type: none;
  margin: 0;
  padding-left: 0;
  font-size: 0.85em;
}

.insights li {
  margin-bottom: 8px;
  padding: 10px;
  border: 1px solid #eee;
  border-radius: 8px;
  background-color: #fafafa;
}

.insight-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.insight-header-left {
  display: flex;
  align-items: center;
  gap: 4px;
}

.insight-type {
  font-size: 0.8em;
  font-weight: bold;
  text-transform: uppercase;
  color: #666;
}

.insight-date {
  font-size: 0.8em;
  color: #606060;
}

.insight-link {
  font-size: 0.8em;
  color: #0a66c2;
  text-decoration: none;
}

.insight-link:hover {
  text-decoration: underline;
}

.insight-text {
  display: -webkit-box;
  -webkit-line-clamp: 7;
  -webkit-box-orient: vertical;
  overflow: hidden;
  white-space: pre-wrap;
}
</style>
