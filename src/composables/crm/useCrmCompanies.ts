import { computed, type MaybeRefOrGetter } from 'vue';
import { toValue } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import crmCompaniesSource from '@/graphql/operations/crm-companies.graphql?raw';
import saveCrmCompanySource from '@/graphql/operations/save-crm-company.graphql?raw';
import deleteCrmCompanySource from '@/graphql/operations/delete-crm-company.graphql?raw';
import updateCompanyStatusSource from '@/graphql/operations/update-company-status.graphql?raw';
import updateCompanyFieldSource from '@/graphql/operations/update-company-field.graphql?raw';
import companyStatusSource from '@/graphql/operations/crm-saved-company-status.graphql?raw';
import type { CrmCompany } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmCompanies(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmCompany[]>(crmCompaniesSource, { enabled });
  return { ...query, records: computed(() => query.result.value?.companies ?? []) };
}

export interface SaveCrmCompanyInput {
  linkedinUrn: string;
  name: string;
  profileUrl?: string;
  industry?: string;
  website?: string;
  description?: string;
  location?: string;
  employeeCountRange?: string;
  logoUrl?: string;
}

export function useCrmCompaniesMutations() {
  const save = useMutation<
    {
      saveCompany: {
        id: string;
        linkedinUrn: string;
        lifecycleStage: string;
        accountClassification: string;
      };
    },
    { input: SaveCrmCompanyInput }
  >(gql(saveCrmCompanySource) as DocumentNode);
  const remove = useMutation<{ deleteCompany: boolean }, { companyId: string }>(
    gql(deleteCrmCompanySource) as DocumentNode,
  );
  const updateStatus = useMutation<
    { updateCompanyStatus: { id: string; lifecycleStage: string; accountClassification: string } },
    { companyId: string; lifecycleStage?: string; accountClassification?: string }
  >(gql(updateCompanyStatusSource) as DocumentNode);
  const updateField = useMutation<
    { updateCompanyField: CrmCompany },
    { companyId: string; fieldKey: string; value: string | null }
  >(gql(updateCompanyFieldSource) as DocumentNode);

  return {
    saveCompany: save.mutate,
    deleteCompany: remove.mutate,
    updateCompanyStatus: updateStatus.mutate,
    updateCompanyField: updateField.mutate,
    savingCompany: save.loading,
    removingCompany: remove.loading,
  };
}

interface SavedCompany {
  id: string;
  linkedinUrn: string;
}

interface LookupVariables {
  linkedinUrn: string;
}

export function useCrmCompanySavedStatus(
  linkedinUrn: MaybeRefOrGetter<string | undefined>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const query = useQuery<{ company: SavedCompany | null }, LookupVariables>(
    gql(companyStatusSource) as DocumentNode,
    {
      variables: computed(() => ({ linkedinUrn: toValue(linkedinUrn) || '' })),
      fetchPolicy: 'network-only',
      enabled,
    },
  );

  return {
    isSaved: computed(() => !!query.result.value?.company),
    recordId: computed(() => query.result.value?.company?.id),
    loading: query.loading,
    error: query.error,
  };
}
