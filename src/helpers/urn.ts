export function parseLinkedInUrn(input: string) {
  const parts = input.split(':')

  if (parts.length < 4 || parts[0] !== 'urn') {
    throw new Error('Invalid URN')
  }

  const [, namespace, entityType, ...rest] = parts

  return {
    scheme: 'urn' as const,
    namespace,
    entityType,
    id: rest.join(':'),
  }
}

/** Persona id used in lead-search PERSONA filters (second id in salesPersona tuple URNs). */
export function getPersonaSearchIdFromUrn(personaUrn: string): string {
  const { id } = parseLinkedInUrn(personaUrn)
  const tupleMatch = id.match(/^\((\d+),(\d+)\)$/)
  if (tupleMatch) return tupleMatch[2]
  return id
}

export function normalizePersonaSearchId(personaIdOrUrn: string): string {
  if (personaIdOrUrn.startsWith('urn:')) {
    return getPersonaSearchIdFromUrn(personaIdOrUrn)
  }
  const tupleMatch = personaIdOrUrn.match(/^\((\d+),(\d+)\)$/)
  if (tupleMatch) return tupleMatch[2]
  return personaIdOrUrn
}

/** `urn:li:fsd_profile:ACoAA…` → `ACoAA…`, which also works in place of the name in profile URLs. */
export function getProfileIdFromUrn(urn?: string | null): string | undefined {
  return urn?.match(/^urn:li:fsd?_profile:(AC[A-Za-z0-9_-]{10,})$/)?.[1]
}

/**
 * Reads the numeric member ID that LinkedIn encodes in a profile ID (`ACoAACzlWL4B…` →
 * `753227966`). Gives nothing when the ID does not have the known layout.
 */
export function getMemberIdFromProfileId(profileId: string): string | undefined {
  try {
    const text = atob(profileId.slice(0, 12).replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(text, (char) => char.charCodeAt(0))
    if (bytes[0] !== 0 || bytes[2] !== 0 || bytes[3] !== 0) return undefined

    const memberId = new DataView(bytes.buffer).getUint32(4)
    return memberId ? String(memberId) : undefined
  } catch {
    return undefined
  }
}
