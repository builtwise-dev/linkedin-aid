import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import workspaceListSource from '@/graphql/operations/crm-workspaces.graphql?raw';
import invitationsSource from '@/graphql/operations/pending-workspace-invitations.graphql?raw';
import createWorkspaceSource from '@/graphql/operations/create-crm-workspace.graphql?raw';
import updateWorkspaceSource from '@/graphql/operations/update-crm-workspace.graphql?raw';
import deleteWorkspaceSource from '@/graphql/operations/delete-crm-workspace.graphql?raw';
import inviteSource from '@/graphql/operations/invite-to-workspace.graphql?raw';
import acceptSource from '@/graphql/operations/accept-workspace-invitations.graphql?raw';
import declineSource from '@/graphql/operations/decline-workspace-invitation.graphql?raw';
import sentInvitationsSource from '@/graphql/operations/workspace-invitations.graphql?raw';
import workspaceMembersSource from '@/graphql/operations/workspace-members.graphql?raw';
import withdrawInvitationSource from '@/graphql/operations/withdraw-workspace-invitation.graphql?raw';
import updateMemberRoleSource from '@/graphql/operations/update-workspace-member-role.graphql?raw';
import removeMemberSource from '@/graphql/operations/remove-workspace-member.graphql?raw';
import leaveWorkspaceSource from '@/graphql/operations/leave-workspace.graphql?raw';

export interface CrmWorkspace {
  id: string;
  name: string;
  role: WorkspaceRole;
}
export type WorkspaceRole = 'owner' | 'admin' | 'member';
export const hasWorkspaceAdminAccess = (role: WorkspaceRole) =>
  role === 'owner' || role === 'admin';
export interface WorkspaceInvitation {
  id: string;
  workspaceId: string;
  workspaceName: string;
  email: string;
  role: 'admin' | 'member';
  inviterName: string;
  inviterEmail: string;
  createdAt: string;
}
export interface SentWorkspaceInvitation extends WorkspaceInvitation {
  status: 'pending' | 'accepted';
}
export interface CrmWorkspaceMember {
  userId: string;
  displayName: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
}

const selectedKey = 'crm-active-workspace';
const workspacesQuery = gql(workspaceListSource) as DocumentNode;
const invitationsQuery = gql(invitationsSource) as DocumentNode;
const sentInvitationsQuery = gql(sentInvitationsSource) as DocumentNode;
const workspaceMembersQuery = gql(workspaceMembersSource) as DocumentNode;

export function useCrmWorkspaces() {
  const workspacesResult = useQuery<{ crmWorkspaces: CrmWorkspace[] }>(workspacesQuery, {
    fetchPolicy: 'network-only',
  });
  const invitationsResult = useQuery<{ pendingWorkspaceInvitations: WorkspaceInvitation[] }>(
    invitationsQuery,
    {
      fetchPolicy: 'network-only',
    },
  );
  const workspaces = computed(() => workspacesResult.result.value?.crmWorkspaces ?? []);
  const invitations = computed(
    () => invitationsResult.result.value?.pendingWorkspaceInvitations ?? [],
  );
  const activeWorkspaceId = ref(localStorage.getItem(selectedKey) ?? '');

  watch(
    [workspaces, activeWorkspaceId],
    ([items, id]) => {
      if (!items.some((item) => item.id === id)) activeWorkspaceId.value = items[0]?.id ?? '';
    },
    { immediate: true },
  );
  watch(
    activeWorkspaceId,
    (id) => {
      if (id) localStorage.setItem(selectedKey, id);
    },
    { immediate: true },
  );

  const create = useMutation<{ createCrmWorkspace: CrmWorkspace }, { name: string }>(
    gql(createWorkspaceSource) as DocumentNode,
  );
  const update = useMutation<
    { updateCrmWorkspace: CrmWorkspace },
    { workspaceId: string; name: string }
  >(gql(updateWorkspaceSource) as DocumentNode);
  const remove = useMutation<{ deleteCrmWorkspace: boolean }, { workspaceId: string }>(
    gql(deleteWorkspaceSource) as DocumentNode,
  );
  const invite = useMutation(gql(inviteSource) as DocumentNode);
  const withdraw = useMutation<{ withdrawWorkspaceInvitation: boolean }, { invitationId: string }>(
    gql(withdrawInvitationSource) as DocumentNode,
  );
  const accept = useMutation<{ acceptWorkspaceInvitation: CrmWorkspace }, { invitationId: string }>(
    gql(acceptSource) as DocumentNode,
  );
  const decline = useMutation<{ declineWorkspaceInvitation: boolean }, { invitationId: string }>(
    gql(declineSource) as DocumentNode,
  );
  const updateMemberRole = useMutation<
    { updateWorkspaceMemberRole: boolean },
    { workspaceId: string; memberUserId: string; role: 'admin' | 'member' }
  >(gql(updateMemberRoleSource) as DocumentNode);
  const removeMember = useMutation<
    { removeWorkspaceMember: boolean },
    { workspaceId: string; memberUserId: string }
  >(gql(removeMemberSource) as DocumentNode);
  const leave = useMutation<{ leaveWorkspace: boolean }, { workspaceId: string }>(
    gql(leaveWorkspaceSource) as DocumentNode,
  );

  return {
    workspaces,
    invitations,
    activeWorkspaceId,
    loading: computed(() => workspacesResult.loading.value || invitationsResult.loading.value),
    refresh: async () => Promise.all([workspacesResult.refetch(), invitationsResult.refetch()]),
    createWorkspace: async (name: string) => {
      const result = await create.mutate({ variables: { name } });
      await workspacesResult.refetch();
      return result?.data?.createCrmWorkspace;
    },
    updateWorkspaceName: async (workspaceId: string, name: string) => {
      const result = await update.mutate({ variables: { workspaceId, name } });
      await workspacesResult.refetch();
      return result?.data?.updateCrmWorkspace;
    },
    deleteWorkspace: async (workspaceId: string) => {
      const result = await remove.mutate({ variables: { workspaceId } });
      await workspacesResult.refetch();
      return result?.data?.deleteCrmWorkspace ?? false;
    },
    inviteToWorkspace: (workspaceId: string, email: string, role: 'admin' | 'member') =>
      invite.mutate({ variables: { workspaceId, email, role } }),
    getSentInvitations: async (workspaceId: string) => {
      const result = await apolloClient.query<{
        workspaceInvitations: SentWorkspaceInvitation[];
      }>({
        query: sentInvitationsQuery,
        variables: { workspaceId },
        fetchPolicy: 'network-only',
      });
      return result.data?.workspaceInvitations ?? [];
    },
    getWorkspaceMembers: async (workspaceId: string) => {
      const result = await apolloClient.query<{
        workspaceMembers: CrmWorkspaceMember[];
      }>({
        query: workspaceMembersQuery,
        variables: { workspaceId },
        fetchPolicy: 'network-only',
      });
      return result.data?.workspaceMembers ?? [];
    },
    withdrawWorkspaceInvitation: async (invitationId: string) => {
      const result = await withdraw.mutate({ variables: { invitationId } });
      return result?.data?.withdrawWorkspaceInvitation ?? false;
    },
    acceptInvitation: async (invitationId: string) => {
      const result = await accept.mutate({ variables: { invitationId } });
      await Promise.all([workspacesResult.refetch(), invitationsResult.refetch()]);
      const acceptedWorkspaceId = result?.data?.acceptWorkspaceInvitation.id;
      if (acceptedWorkspaceId) activeWorkspaceId.value = acceptedWorkspaceId;
    },
    declineInvitation: async (invitationId: string) => {
      const result = await decline.mutate({ variables: { invitationId } });
      await invitationsResult.refetch();
      return result?.data?.declineWorkspaceInvitation ?? false;
    },
    updateWorkspaceMemberRole: async (
      workspaceId: string,
      memberUserId: string,
      role: 'admin' | 'member',
    ) => {
      const result = await updateMemberRole.mutate({
        variables: { workspaceId, memberUserId, role },
      });
      return result?.data?.updateWorkspaceMemberRole ?? false;
    },
    removeWorkspaceMember: async (workspaceId: string, memberUserId: string) => {
      const result = await removeMember.mutate({ variables: { workspaceId, memberUserId } });
      return result?.data?.removeWorkspaceMember ?? false;
    },
    leaveWorkspace: async (workspaceId: string) => {
      const result = await leave.mutate({ variables: { workspaceId } });
      await workspacesResult.refetch();
      return result?.data?.leaveWorkspace ?? false;
    },
  };
}
