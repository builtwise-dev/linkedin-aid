import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies, useCrmCompaniesMutations } from '@/composables/crm/useCrmCompanies';
import { calendarDay, useCrmObjectRecords } from '@/composables/crm/useCrmObjectRecords';
import type { CrmViewRecord } from '@/composables/crm/crmViewQuery';
import type { CrmCompany } from '@/types/crm/data';

// Companies fields stored in their own column that can be edited from a view.
// Mirrors the API's column map; everything else is computed, filled in by an
// integration, or points at another record (people, deals, tasks).
const EDITABLE_KEYS = new Set([
  'name',
  'linkedinUrl',
  'website',
  'description',
  'industry',
  'categories',
  'companyType',
  'specialties',
  'location',
  'headquarters',
  'employeeCount',
  'employeeCountRange',
  'yearFounded',
  'foundationDate',
  'leadSource',
  'labels',
  'lifecycleStage',
  'accountClassification',
]);

// View field keys whose `Company` property has a different name.
const COMPANY_PROPERTIES: Record<string, keyof CrmCompany & string> = {
  linkedinUrl: 'profileUrl',
};

// The name and status columns always hold a value, so they cannot be cleared.
const REQUIRED_KEYS = ['name', 'lifecycleStage', 'accountClassification'];

function personName(person: { firstName?: string | null; lastName?: string | null }) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person';
}

/** Maps a company onto the keys of the Companies object definition's standard fields. */
function toViewRecord(company: CrmCompany): CrmViewRecord {
  const relationships = company.personRelationships ?? [];

  return {
    linkedinUrl: company.profileUrl,
    logo: company.logoUrl,
    foundationDate: calendarDay(company.foundationDate),
    people: relationships.map(personName),
    primaryPeople: relationships.filter((relationship) => relationship.isPrimary).map(personName),
    deals: (company.deals ?? []).map((deal) => deal.title),
  };
}

export function useCrmCompaniesList() {
  const {
    records: companies,
    loading: recordsLoading,
    error: recordsError,
    refetch,
  } = useCrmCompanies();

  const { deleteCompany, removingCompany, updateCompanyField } = useCrmCompaniesMutations();

  const {
    objectId,
    defaultLayout,
    defaultGroupBy,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
  } = useCrmObjectRecords<CrmCompany>({
    objectKey: 'companies',
    records: companies,
    recordsLoading,
    recordsError,
    refetchRecords: refetch,
    editableKeys: EDITABLE_KEYS,
    requiredKeys: REQUIRED_KEYS,
    properties: COMPANY_PROPERTIES,
    toRecord: toViewRecord,
    recordName: (company) => company.name || 'Company',
    saveField: (companyId, fieldKey, value, optimistic) =>
      updateCompanyField({
        variables: { companyId, fieldKey, value },
        ...(optimistic && { optimisticResponse: { updateCompanyField: optimistic } }),
      }),
  });

  const { confirmAction } = useConfirmDialog();
  const { notifyError, notifySuccess, errorText } = useSnackbar();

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
    objectId,
    defaultLayout,
    defaultGroupBy,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    removingCompany,
    removeCompany,
    removeCompanies,
    updateField,
  };
}
