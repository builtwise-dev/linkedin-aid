import { ApolloClient, HttpLink, InMemoryCache, ApolloLink } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import { auth } from '@/utils/firebase';

const httpLink = new HttpLink({ uri: import.meta.env.WXT_API_URL });

const firebaseAuthLink = new SetContextLink(async (previousContext) => {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : null;
  const routeWorkspaceId = location.hash
    .replace(/^#\/?/, '')
    .split('?')[0]
    .split('/')
    .filter(Boolean)[0];
  const workspaceId = routeWorkspaceId || localStorage.getItem('crm-active-workspace');

  return {
    headers: {
      ...previousContext.headers,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
    },
  };
});

export const apolloClient = new ApolloClient({
  link: ApolloLink.from([firebaseAuthLink, httpLink]),
  cache: new InMemoryCache(),
});
