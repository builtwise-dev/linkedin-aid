const sourceTitles: Record<string, string> = {
  manual: 'Manual',
  linkedin: 'LinkedIn',
  calendar: 'Calendar',
  email: 'Email integration',
  integration: 'Integration',
  derived: 'Derived',
  ai: 'AI enrichment',
  system: 'System',
};

/** What fills a field, such as “LinkedIn, Manual”. */
export function describeFieldSources(sources: string[]) {
  return sources.map((source) => sourceTitles[source] ?? source).join(', ');
}
