import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies, useCrmCompaniesMutations } from '@/composables/crm/useCrmCompanies';
import { useCrmObjectRecords } from '@/composables/crm/useCrmObjectRecords';
import {
  FORMATTED_VALUES,
  RELATED_RECORDS,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import {
  formatEmployeeGrowth,
  formatRevenueRange,
  mainEmployeeGrowth,
} from '@/helpers/company-figures-helper';
import type { CrmCompany } from '@/types/crm/data';

/** Address query that opens the Companies page with background companies shown. */
export const ALL_COMPANIES_QUERY = { companies: 'all' };

/** Address query that opens the Companies page with the review open. */
export const COMPANY_REVIEW_QUERY = { review: 'open' };

function personName(person: { firstName?: string | null; lastName?: string | null }) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person';
}

/** Values of Companies fields that come from related records or have several parts. */
function toViewRecord(company: CrmCompany): CrmViewRecord {
  const relationships = company.personRelationships ?? [];
  const primary = relationships.filter((relationship) => relationship.isPrimary);
  const related = (person: (typeof relationships)[number]) => ({
    name: personName(person),
    image: person.profileImageUrl,
  });

  return {
    logo: company.logoUrl,
    revenueRange: company.revenueRange?.min ?? company.revenueRange?.max ?? null,
    employeeGrowth: mainEmployeeGrowth(company.employeeGrowth),
    [FORMATTED_VALUES]: {
      revenueRange: formatRevenueRange(company.revenueRange),
      employeeGrowth: formatEmployeeGrowth(company.employeeGrowth),
    },
    people: relationships.map(personName),
    primaryPeople: primary.map(personName),
    deals: (company.deals ?? []).map((deal) => deal.title),
    [RELATED_RECORDS]: {
      people: relationships.map(related),
      primaryPeople: primary.map(related),
    },
  };
}

export function useCrmCompaniesList() {
  const {
    records: companies,
    trackedRecords,
    loading: recordsLoading,
    error: recordsError,
    refetch,
  } = useCrmCompanies();

  const {
    deleteCompany,
    removingCompany,
    updateCompanyField,
    resetCompanyField,
    setCompaniesTracked,
    trackingCompanies,
  } = useCrmCompaniesMutations();

  // Companies that only appear in people's job history are hidden until asked for.
  const route = useRoute();
  const router = useRouter();
  const showAll = ref(false);

  watch(
    () => route.query.companies,
    (value) => {
      if (value === ALL_COMPANIES_QUERY.companies) showAll.value = true;
    },
    { immediate: true },
  );

  // The address must not ask for them anymore, or it could not ask again.
  watch(showAll, (all) => {
    if (!all && route.query.companies) {
      void router.replace({ query: { ...route.query, companies: undefined } });
    }
  });

  const listedCompanies = computed(() => (showAll.value ? companies.value : trackedRecords.value));
  const backgroundCount = computed(() => companies.value.length - trackedRecords.value.length);

  const {
    objectId,
    recordLabel,
    defaultLayout,
    defaultGroupBy,
    defaultVisibleFields,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
    resetField,
  } = useCrmObjectRecords<CrmCompany>({
    objectKey: 'companies',
    records: listedCompanies,
    recordsLoading,
    recordsError,
    refetchRecords: refetch,
    toRecord: toViewRecord,
    recordName: (company) => company.name || 'Company',
    saveField: (companyId, fieldKey, value, optimistic) =>
      updateCompanyField({
        variables: { companyId, fieldKey, value },
        ...(optimistic && { optimisticResponse: { updateCompanyField: optimistic } }),
      }),
    resetField: async (companyId, fieldKey) =>
      (await resetCompanyField({ variables: { companyId, fieldKey } }))?.data?.resetCompanyField,
  });

  const { confirmAction } = useConfirmDialog();
  const { notifyError, notifySuccess, errorText } = useSnackbar();

  /** Adds companies to the list or moves them to the background; resolves to whether it worked. */
  const setTracked = async (companyIds: string[], isTracked: boolean) => {
    if (!companyIds.length) return false;

    const name = companies.value.find((company) => company.id === companyIds[0])?.name;
    const subject =
      companyIds.length === 1 ? (name ?? 'Company') : `${companyIds.length} companies`;

    try {
      await setCompaniesTracked({ variables: { companyIds, isTracked } });
      notifySuccess(
        isTracked ? `${subject} added to your companies.` : `${subject} moved to the background.`,
      );
      return true;
    } catch (caught) {
      notifyError(errorText(caught, 'Could not update your companies.'));
      return false;
    }
  };

  const removeCompany = async (companyId: string) => {
    const company = companies.value.find((item) => item.id === companyId);

    if (
      !(await confirmAction({
        title: `Remove ${company?.name ?? 'this company'} from your CRM?`,
        message: 'The company record and its CRM relationships will be removed.',
        confirmText: 'Remove',
      }))
    )
      return;

    try {
      await deleteCompany({ variables: { companyId } });
      await refetch();
      notifySuccess('Company removed from CRM.');
    } catch (caught) {
      notifyError(errorText(caught, 'Could not remove company.'));
    }
  };

  /** Removes several companies after one confirmation; resolves to whether any were removed. */
  const removeCompanies = async (companyIds: string[]) => {
    if (!companyIds.length) return false;

    const count = companyIds.length;
    const noun = count === 1 ? 'company' : 'companies';

    if (
      !(await confirmAction({
        title: `Remove ${count} ${noun} from your CRM?`,
        message: 'Their CRM records and relationships will be removed.',
        confirmText: 'Remove',
      }))
    )
      return false;

    const results = await Promise.allSettled(
      companyIds.map((companyId) => deleteCompany({ variables: { companyId } })),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;

    await refetch();

    if (failed) {
      notifyError(`Could not remove ${failed} of ${count} ${noun}.`);
    } else {
      notifySuccess(`${count} ${noun} removed from CRM.`);
    }

    return failed < count;
  };

  return {
    companies,
    refetch,
    showAll,
    backgroundCount,
    setTracked,
    trackingCompanies,
    objectId,
    recordLabel,
    defaultLayout,
    defaultGroupBy,
    defaultVisibleFields,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    removingCompany,
    removeCompany,
    removeCompanies,
    updateField,
    resetField,
  };
}
