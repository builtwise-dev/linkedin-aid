import { Persona } from '@/types/linkedin/search/salesApiPersonas';

export enum SearchSessionSource {
  SEARCH = 'search',
  COMPANY = 'company',
}

export enum SearchApiQueryType {
  SEARCH_QUERY = 'searchQuery',
  RELATIONSHIP_EXPLORER = 'relationshipExplorerSearchQuery',
  ORGANIZATION = 'organization',
}

export interface SearchSession {
  id: string;
  query: string;
  tabUrl?: string;
  total: number;
  pageSize: number;
  leadUrnsByPage: Record<number, string[]>;
  updatedAt: number;
  searchTitle?: string;
  heroCard?: any;
  companyUrn?: string;
  personaId?: string;
  source?: SearchSessionSource;
}

export interface PersonasStorage {
  general: Persona[];
  byCompany: Record<string, Persona[]>;
}
