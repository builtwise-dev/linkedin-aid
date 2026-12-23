import { computed } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

export interface CrmFieldDefinition {
  id: string;
  key: string;
  label: string;
  type: string;
  kind?: string | null;
  required?: boolean | null;
  options?: string | null;
  tagGroupId?: string | null;
  relatedObjectKey?: string | null;
  /** Whether a view can change the value. */
  editable: boolean;
  /** Values are in the record's `customFieldValues`, even for some standard fields. */
  storedAsValue: boolean;
  /** Record property that holds the value; the field key when not set. */
  recordProperty?: string | null;
}

export interface CrmObjectDefinition {
  id: string;
  key: string;
  /** Name of one record, such as `Person`. */
  label: string;
  defaultLayout?: string | null;
  defaultGroupBy?: string | null;
  /** Keys of the fields the default view shows, in order. */
  defaultVisibleFields: string[];
  fields: CrmFieldDefinition[];
}

const definitionsDocument = gql(definitionsSource) as DocumentNode;

/** The API's definition of an object in the current workspace, such as `people`. */
export function useCrmObjectDefinition(objectKey: string) {
  const { workspaceId } = useCrmWorkspaceRoute();

  // The definitions change rarely, so cached ones render at once while a fresh copy loads.
  const query = useQuery<{ crmObjectDefinitions: CrmObjectDefinition[] }, { workspaceId: string }>(
    definitionsDocument,
    {
      variables: computed(() => ({ workspaceId: workspaceId.value ?? '' })),
      fetchPolicy: 'cache-and-network',
      enabled: computed(() => Boolean(workspaceId.value)),
    },
  );

  const definition = computed(() =>
    query.result.value?.crmObjectDefinitions.find((item) => item.key === objectKey),
  );

  return { workspaceId, query, definition };
}
