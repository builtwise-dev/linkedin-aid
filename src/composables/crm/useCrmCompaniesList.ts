import { computed } from 'vue';
import { useWindowVirtualizer } from '@tanstack/vue-virtual';
import { tableFeatures, useTable, type ColumnDef } from '@tanstack/vue-table';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmCompaniesMutations } from '@/composables/crm/useCrmCompanies';
import type { CrmCompany } from '@/types/crm/data';

const lifecycleOptions = [
  { title: 'Prospect', value: 'prospect' },
  { title: 'Customer', value: 'customer' },
  { title: 'Former customer', value: 'former_customer' },
];
const classificationOptions = [
  { title: 'Target', value: 'target' },
  { title: 'Active account', value: 'active_account' },
  { title: 'Partner', value: 'partner' },
];

export function useCrmCompaniesList() {
  const { records: companies, loading, error, refetch } = useCrmCompanies();
  const { deleteCompany, removingCompany, updateCompanyStatus } = useCrmCompaniesMutations();
  const { confirmAction } = useConfirmDialog();
  const { notifyError, notifySuccess, errorText } = useSnackbar();
  const features = tableFeatures({});
  const columns: ColumnDef<typeof features, CrmCompany>[] = [
    { accessorKey: 'name' },
    { accessorKey: 'industry' },
    { accessorKey: 'location' },
    { accessorKey: 'lifecycleStage' },
  ];
  const table = useTable({
    features,
    columns,
    data: companies,
    getRowId: (company: CrmCompany) => company.id,
  });
  const rows = computed(() => table.getRowModel().rows);
  const virtualizer = useWindowVirtualizer(
    computed(() => ({
      count: rows.value.length,
      estimateSize: () => 88,
      getItemKey: (index: number) => rows.value[index]?.id ?? index,
      overscan: 8,
    })),
  );

  const run = async (action: () => Promise<unknown>, failure: string, success?: string) => {
    try {
      await action();
      if (success) notifySuccess(success);
    } catch (caught) {
      notifyError(errorText(caught, failure));
    }
  };
  const setLifecycle = (companyId: string, lifecycleStage: string) =>
    run(async () => {
      await updateCompanyStatus({ variables: { companyId, lifecycleStage } });
      await refetch();
    }, 'Could not update lifecycle stage.');
  const setClassification = (companyId: string, accountClassification: string) =>
    run(async () => {
      await updateCompanyStatus({ variables: { companyId, accountClassification } });
      await refetch();
    }, 'Could not update classification.');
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
    await run(
      async () => {
        await deleteCompany({ variables: { companyId } });
        await refetch();
      },
      'Could not remove company.',
      'Company removed from CRM.',
    );
  };

  return {
    companies,
    loading,
    error,
    refetch,
    rows,
    virtualizer,
    removingCompany,
    lifecycleOptions,
    classificationOptions,
    setLifecycle,
    setClassification,
    removeCompany,
  };
}
