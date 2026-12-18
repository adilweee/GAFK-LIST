export type GafkAredlCandidate = { id: number; name: string; creator: string | null };
export type AredlLevel = { id: string; name: string; position: number };
export type UnmatchedAredlLevel = GafkAredlCandidate & { reason: 'not-found' | 'creator-mismatch' };

type AredlCreator = { username?: string | null; global_name?: string | null };

const normalize = (value: string | null | undefined) => (value ?? '')
  .normalize('NFKC')
  .toLocaleLowerCase('en-US')
  .replace(/[^\p{L}\p{N}]+/gu, '');

export async function fetchAredlLevels(): Promise<AredlLevel[]> {
  const response = await fetch('https://api.aredl.net/v2/api/aredl/levels', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`AREDL API returned ${response.status}.`);
  const payload: unknown = await response.json();
  if (!Array.isArray(payload) || payload.length === 0 || !payload.every((level) =>
    typeof level?.id === 'string' && typeof level?.name === 'string' && Number.isFinite(level?.position))) {
    throw new Error('AREDL returned an unexpected list.');
  }
  return payload as AredlLevel[];
}

async function fetchCreators(levelId: string): Promise<AredlCreator[]> {
  try {
    const response = await fetch(`https://api.aredl.net/v2/api/aredl/levels/${encodeURIComponent(levelId)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return [];
    const detail = await response.json();
    return Array.isArray(detail?.creators) ? detail.creators : [];
  } catch {
    return [];
  }
}

function matchesCreator(localCreator: string | null, creators: AredlCreator[]) {
  const localNames = (localCreator ?? '').split(/[,/&+]|\s+and\s+/i).map(normalize).filter(Boolean);
  const sourceNames = creators.flatMap((creator) => [creator.global_name, creator.username]).map(normalize).filter(Boolean);
  return localNames.some((name) => sourceNames.includes(name));
}

export async function matchGafkLevelsToAredl(levels: GafkAredlCandidate[], aredl: AredlLevel[]) {
  const aredlByName = new Map<string, AredlLevel[]>();
  for (const level of aredl) {
    const key = normalize(level.name);
    if (!key) continue;
    const group = aredlByName.get(key) ?? [];
    group.push(level);
    aredlByName.set(key, group);
  }

  const gafkByName = new Map<string, GafkAredlCandidate[]>();
  for (const level of levels) {
    const key = normalize(level.name);
    const group = gafkByName.get(key) ?? [];
    group.push(level);
    gafkByName.set(key, group);
  }

  const duplicateCandidates = [...gafkByName.entries()]
    .filter(([key, local]) => local.length > 1 || (aredlByName.get(key)?.length ?? 0) > 1)
    .flatMap(([key]) => aredlByName.get(key) ?? []);
  const uniqueCandidates = [...new Map(duplicateCandidates.map((level) => [level.id, level])).values()];
  const creatorData = new Map<string, AredlCreator[]>();
  for (let i = 0; i < uniqueCandidates.length; i += 5) {
    const results = await Promise.all(uniqueCandidates.slice(i, i + 5).map(async (level) => [level.id, await fetchCreators(level.id)] as const));
    for (const [id, creators] of results) creatorData.set(id, creators);
  }

  const matches = new Map<number, AredlLevel>();
  const unmatched: UnmatchedAredlLevel[] = [];
  for (const [key, localLevels] of gafkByName) {
    const candidates = aredlByName.get(key) ?? [];
    if (localLevels.length === 1 && candidates.length === 1) {
      matches.set(localLevels[0].id, candidates[0]);
      continue;
    }
    const unused = new Set(candidates.map((candidate) => candidate.id));
    for (const local of localLevels) {
      if (!candidates.length) {
        unmatched.push({ ...local, reason: 'not-found' });
        continue;
      }
      const creatorCandidates = candidates.filter((candidate) => unused.has(candidate.id) && matchesCreator(local.creator, creatorData.get(candidate.id) ?? []));
      if (creatorCandidates.length === 1) {
        matches.set(local.id, creatorCandidates[0]);
        unused.delete(creatorCandidates[0].id);
      } else {
        unmatched.push({ ...local, reason: 'creator-mismatch' });
      }
    }
  }

  return { matches, unmatched };
}
