import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { pointsForPlacement, rebuildPlayerPoints } from '@/lib/points';
import { createAdminClient } from '@/lib/supabase-admin';

type GafkLevel = { id: number; name: string; creator: string | null; placement: number; aredl_placement: number | null };
type AredlLevel = { id: string; name: string; position: number | null };
type AredlCreator = { username?: string | null; global_name?: string | null };

const normalize = (value: string | null | undefined) => (value ?? '')
  .normalize('NFKC')
  .toLocaleLowerCase('en-US')
  .replace(/[^\p{L}\p{N}]+/gu, '');

function creatorMatches(localCreator: string | null, creators: AredlCreator[]) {
  const localNames = (localCreator ?? '').split(/[,/&+]|\s+and\s+/i).map(normalize).filter(Boolean);
  if (!localNames.length) return false;
  const aredlNames = creators.flatMap((creator) => [creator.global_name, creator.username]).map(normalize).filter(Boolean);
  return localNames.some((name) => aredlNames.includes(name));
}

async function fetchAredlCreators(levelId: string): Promise<AredlCreator[]> {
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

export async function POST() {
  const profile = await currentProfile();
  if (!profile || !['owner', 'moderator'].includes(profile.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let aredlLevels: AredlLevel[];
  try {
    const response = await fetch('https://api.aredl.net/v2/api/aredl/levels', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return NextResponse.json({ error: `AREDL API returned ${response.status}. No placements were changed.` }, { status: 502 });
    const payload = await response.json();
    if (!Array.isArray(payload) || payload.length === 0 || !payload.every((level) => typeof level?.name === 'string' && Number.isFinite(level?.position))) {
      return NextResponse.json({ error: 'AREDL returned an unexpected list. No placements were changed.' }, { status: 502 });
    }
    aredlLevels = payload as AredlLevel[];
  } catch {
    return NextResponse.json({ error: 'Could not reach AREDL. No placements were changed.' }, { status: 502 });
  }

  const db = createAdminClient();
  const { data, error } = await db.from('levels')
    .select('id,name,creator,placement,aredl_placement')
    .eq('status', 'active')
    .not('placement', 'is', null)
    .order('placement');
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const gafkLevels = (data ?? []) as GafkLevel[];
  if (!gafkLevels.length) return NextResponse.json({ error: 'There are no placed active GAFK levels to sort.' }, { status: 400 });

  const aredlByName = new Map<string, AredlLevel[]>();
  for (const level of aredlLevels) {
    const key = normalize(level.name);
    if (!key) continue;
    const group = aredlByName.get(key) ?? [];
    group.push(level);
    aredlByName.set(key, group);
  }
  const gafkByName = new Map<string, GafkLevel[]>();
  for (const level of gafkLevels) {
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
    const batch = uniqueCandidates.slice(i, i + 5);
    const results = await Promise.all(batch.map(async (level) => [level.id, await fetchAredlCreators(level.id)] as const));
    for (const [id, creators] of results) creatorData.set(id, creators);
  }

  const matches = new Map<number, AredlLevel>();
  let ambiguous = 0;
  for (const [key, localLevels] of gafkByName) {
    const candidates = aredlByName.get(key) ?? [];
    if (!candidates.length) continue;
    if (localLevels.length === 1 && candidates.length === 1) {
      matches.set(localLevels[0].id, candidates[0]);
      continue;
    }

    const unused = new Set(candidates.map((candidate) => candidate.id));
    for (const local of localLevels) {
      const creatorCandidates = candidates.filter((candidate) => unused.has(candidate.id) && creatorMatches(local.creator, creatorData.get(candidate.id) ?? []));
      if (creatorCandidates.length === 1) {
        matches.set(local.id, creatorCandidates[0]);
        unused.delete(creatorCandidates[0].id);
      } else {
        ambiguous += 1;
      }
    }
  }

  const matchedLevels = gafkLevels.filter((level) => matches.has(level.id));
  if (!matchedLevels.length) return NextResponse.json({ error: 'No levels matched by name and creator. Existing placements were kept.' }, { status: 400 });

  for (const level of matchedLevels) {
    const result = await db.from('levels').update({ aredl_placement: matches.get(level.id)!.position }).eq('id', level.id);
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  const ordered = [
    ...matchedLevels.sort((a, b) => matches.get(a.id)!.position! - matches.get(b.id)!.position!),
    ...gafkLevels.filter((level) => !matches.has(level.id)).sort((a, b) => a.placement - b.placement),
  ];
  for (const level of ordered) {
    const result = await db.from('levels').update({ placement: -Number(level.id) }).eq('id', level.id);
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 });
  }
  for (const [index, level] of ordered.entries()) {
    const placement = index + 1;
    const result = await db.from('levels').update({ placement, points: pointsForPlacement(placement) }).eq('id', level.id);
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  await rebuildPlayerPoints();
  return NextResponse.json({ updated: ordered.length, matched: matchedLevels.length, unmatched: gafkLevels.length - matchedLevels.length, ambiguous });
}
