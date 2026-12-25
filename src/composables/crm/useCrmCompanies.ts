import { computed, type MaybeRefOrGetter } from 'vue';
import { toValue } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import crmCompaniesSource from '@/graphql/operations/crm-companies.graphql?raw';
import saveCrmCompanySource from '@/graphql/operations/save-crm-company.graphql?raw';
import deleteCrmCompanySource from '@/graphql/operations/delete-crm-company.graphql?raw';
import updateCompanyFieldSource from '@/graphql/operations/update-company-field.graphql?raw';
import resetCompanyFieldSource from '@/graphql/operations/reset-company-field.graphql?raw';
import setCompaniesTrackedSource from '@/graphql/operations/set-companies-tracked.graphql?raw';
import companyStatusSource from '@/graphql/operations/crm-saved-company-status.graphql?raw';
import type { CompanyEmployeeGrowth, CompanyRevenueRange } from '@/helpers/company-figures-helper';
import type { CrmCompany } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmCompanies(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmCompany[]>(crmCompaniesSource, { enabled });
  const records = computed(() => query.result.value?.companies ?? []);

  return {
    ...query,
    /** Every company, including those that only appear in people's job history. */
    records,
    /** Companies the workspace works with. */
    trackedRecords: computed(() => records.value.filter((company) => company.isTracked)),
  };
}

/** What LinkedIn shows about a company, apart from its name and page. */
export interface SaveCrmCompanyDetails {
  industry?: string;
  website?: string;
  description?: string;
  location?: string;
  employeeCountRange?: string;
  employeeCount?: number;
  companyType?: string;
  specialties?: string[];
  headquarters?: string;
  yearFounded?: number;
  revenueRange?: CompanyRevenueRange;
  employeeGrowth?: CompanyEmployeeGrowth[];
  decisionMakerCount?: number;
}

export interface SaveCrmCompanyInput extends SaveCrmCompanyDetails {
  linkedinUrn: string;
  name: string;
  profileUrl?: string;
  logoUrl?: string;
}

export function useCrmCompaniesMutations() {
  const save = useMutation<
    {
      saveCompany: {
        id: string;
        linkedinUrn: string;
        lifecycleStage?: string | null;
        accountClassification: string;
      };
    },
    { input: SaveCrmCompanyInput }
  >(gql(saveCrmCompanySource) as DocumentNode);
  const remove = useMutation<{ deleteCompany: boolean }, { companyId: string }>(
    gql(deleteCrmCompanySource) as DocumentNode,
  );
  const updateField = useMutation<
    { updateCompanyField: CrmCompany },
    { companyId: string; fieldKey: string; value: string | null }
  >(gql(updateCompanyFieldSource) as DocumentNode);
  const resetField = useMutation<
    { resetCompanyField: Partial<CrmCompany> & { id: string } },
    { companyId: string; fieldKey: string }
  >(gql(resetCompanyFieldSource) as DocumentNode);
  const setTracked = useMutation<
    { setCompaniesTracked: Partial<CrmCompany>[] },
    { companyIds: string[]; isTracked: boolean }
  >(gql(setCompaniesTrackedSource) as DocumentNode);

  return {
    saveCompany: save.mutate,
    deleteCompany: remove.mutate,
    updateCompanyField: updateField.mutate,
    resetCompanyField: resetField.mutate,
    setCompaniesTracked: setTracked.mutate,
    savingCompany: save.loading,
    removingCompany: remove.loading,
    trackingCompanies: setTracked.loading,
  };
}

/** A saved company with the values that LinkedIn fills. */
export type SavedCrmCompany = Pick<
  CrmCompany,
  'id' | 'linkedinUrn' | 'isTracked' | 'name' | 'profileUrl' | 'manualProperties' | 'updatedAt'
> &
  Pick<CrmCompany, keyof SaveCrmCompanyDetails>;

interface LookupVariables {
  linkedinUrn: string;
}

export function useCrmCompanySavedStatus(
  linkedinUrn: MaybeRefOrGetter<string | undefined>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const query = useQuery<{ company: SavedCrmCompany | null }, LookupVariables>(
    gql(companyStatusSource) as DocumentNode,
    {
      variables: computed(() => ({ linkedinUrn: toValue(linkedinUrn) || '' })),
      fetchPolicy: 'network-only',
      enabled,
    },
  );

  return {
    // A company known only from someone's job history still has to be saved.
    isSaved: computed(() => !!query.result.value?.company?.isTracked),
    recordId: computed(() => query.result.value?.company?.id),
    record: computed(() => query.result.value?.company ?? null),
    refetch: query.refetch,
    loading: query.loading,
    error: query.error,
  };
}
