import { computed } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import { workspaceContext } from '@/graphql/workspace-context';
import recentRecordsSource from '@/graphql/operations/crm-recent-records.graphql?raw';
import type { CrmCompany, CrmPerson } from '@/types/crm/data';

export type RecentCrmPerson = Pick<
  CrmPerson,
  | 'id'
  | 'linkedinMemberId'
  | 'salesNavigatorId'
  | 'publicIdentifier'
  | 'profileUrl'
  | 'profileImageUrl'
  | 'firstName'
  | 'lastName'
  | 'headline'
  | 'location'
  | 'manualProperties'
  | 'currentTitle'
  | 'companyRelationships'
  | 'updatedAt'
>;

export type RecentCrmCompany = Pick<
  CrmCompany,
  | 'id'
  | 'linkedinUrn'
  | 'name'
  | 'profileUrl'
  | 'logoUrl'
  | 'industry'
  | 'location'
  | 'employeeCountRange'
  | 'employeeCount'
  | 'manualProperties'
  | 'isPlaceholder'
  | 'isTracked'
  | 'updatedAt'
>;

/** Saved people and companies of a workspace, with only what a short list shows. */
export function useCrmRecentRecords(workspaceId: string) {
  // Not cached: status lookups store the same people with fewer relationship fields.
  const query = useQuery<{ people: RecentCrmPerson[]; companies: RecentCrmCompany[] }>(
    gql(recentRecordsSource) as DocumentNode,
    { fetchPolicy: 'no-cache', context: workspaceContext(workspaceId) },
  );

  return {
    isLoaded: computed(() => !!query.result.value),
    people: computed(() => query.result.value?.people ?? []),
    companies: computed(() =>
      // Others only appear in people's job history.
      (query.result.value?.companies ?? []).filter((company) => company.isTracked),
    ),
    error: query.error,
    refetch: query.refetch,
  };
}
