import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import linkPersonCompanySource from '@/graphql/operations/link-person-company.graphql?raw';
import unlinkPersonCompanySource from '@/graphql/operations/unlink-person-company.graphql?raw';

export function useCrmPersonCompanyRelations() {
  const link = useMutation<
    { linkPersonToCompany: { id: string } },
    {
      personId: string;
      companyId: string;
      roleTitle?: string;
      isCurrent?: boolean;
      isPrimary?: boolean;
    }
  >(gql(linkPersonCompanySource) as DocumentNode);
  const unlink = useMutation<
    { unlinkPersonFromCompany: { id: string } },
    { personId: string; companyId: string }
  >(gql(unlinkPersonCompanySource) as DocumentNode);

  return {
    linkPersonToCompany: link.mutate,
    unlinkPersonFromCompany: unlink.mutate,
  };
}
