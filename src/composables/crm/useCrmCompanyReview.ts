import { computed, ref } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import companyReviewSource from '@/graphql/operations/crm-company-review.graphql?raw';
import mergeCompaniesSource from '@/graphql/operations/merge-crm-companies.graphql?raw';
import separateCompanySource from '@/graphql/operations/separate-crm-company.graphql?raw';
import keepCompaniesSeparateSource from '@/graphql/operations/keep-crm-companies-separate.graphql?raw';
import setPositionCompanySource from '@/graphql/operations/set-position-company.graphql?raw';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';
import type { CrmCompanyDuplicate, CrmCompanyReview, CrmPositionCheck } from '@/types/crm/data';

/** The company a member picks for a position: a saved one, or one by name. */
export type PositionCompanyChoice = { companyId: string } | { companyName: string };

/**
 * Possible duplicates and doubtful LinkedIn links, with the actions that
 * settle them. `refetchCompanies` reloads the companies an action changed.
 */
export function useCrmCompanyReview(refetchCompanies: () => Promise<unknown>) {
  const query = useCrmQuery<CrmCompanyReview>(companyReviewSource);

  const duplicates = computed(() => query.result.value?.companyReview.duplicates ?? []);
  const positions = computed(() => query.result.value?.companyReview.positions ?? []);

  const merge = useMutation<
    { mergeCompanies: { id: string } },
    { companyId: string; mergedCompanyIds: string[] }
  >(gql(mergeCompaniesSource) as DocumentNode);
  const separate = useMutation<{ separateCompany: { id: string }[] }, { aliasId: string }>(
    gql(separateCompanySource) as DocumentNode,
  );
  const keepSeparate = useMutation<
    { keepCompaniesSeparate: boolean },
    { companyId: string; otherCompanyId: string }
  >(gql(keepCompaniesSeparateSource) as DocumentNode);
  const setPositionCompany = useMutation<
    { setPositionCompany: { id: string } },
    { positionId: string; companyId?: string; companyName?: string; applyToSame: boolean }
  >(gql(setPositionCompanySource) as DocumentNode);

  const { confirmAction } = useConfirmDialog();
  const { notifyError, notifySuccess, errorText } = useSnackbar();

  const saving = ref(false);

  /** Runs an action and reloads what it changed; resolves to whether it worked. */
  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    saving.value = true;

    try {
      await action();
      await Promise.all([query.refetch(), refetchCompanies()]);
      notifySuccess(success);
      return true;
    } catch (caught) {
      notifyError(errorText(caught, failure));
      return false;
    } finally {
      saving.value = false;
    }
  };

  const mergeCompanies = (companyId: string, mergedCompanyIds: string[], name: string) =>
    run(
      () => merge.mutate({ variables: { companyId, mergedCompanyIds } }),
      `Merged into ${name}.`,
      'Could not merge the companies.',
    );

  const separateCompany = async (alias: { id: string; name: string }, companyName: string) => {
    const confirmed = await confirmAction({
      title: `Separate ${alias.name} from ${companyName}?`,
      message: `${alias.name} becomes its own company again, with its positions. Deals, notes and tasks stay with ${companyName}.`,
      confirmText: 'Separate',
      color: 'primary',
    });
    if (!confirmed) return false;

    return run(
      () => separate.mutate({ variables: { aliasId: alias.id } }),
      `${alias.name} is its own company again.`,
      'Could not separate the companies.',
    );
  };

  const dismissDuplicate = ({ companyId, duplicateId }: CrmCompanyDuplicate) =>
    run(
      () => keepSeparate.mutate({ variables: { companyId, otherCompanyId: duplicateId } }),
      'These companies will not be suggested again.',
      'Could not save your answer.',
    );

  const resolvePosition = (
    { positionId }: CrmPositionCheck,
    choice: PositionCompanyChoice,
    applyToSame: boolean,
  ) =>
    run(
      () => setPositionCompany.mutate({ variables: { positionId, ...choice, applyToSame } }),
      'Company saved. LinkedIn saves will keep it.',
      'Could not save the company.',
    );

  return {
    duplicates,
    positions,
    reviewCount: computed(() => duplicates.value.length + positions.value.length),
    reviewError: query.error,
    saving,
    mergeCompanies,
    separateCompany,
    dismissDuplicate,
    resolvePosition,
  };
}
