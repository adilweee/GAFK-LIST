import { hasPermission } from '@/lib/permissions';
import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { fetchAredlLevels, matchGafkLevelsToAredl } from '@/lib/aredl-matching';
import { pointsForPlacement, rebuildPlayerPoints } from '@/lib/points';
import { createAdminClient } from '@/lib/supabase-admin';

export async function POST() {
  const profile = await currentProfile();
  if (!profile || (!hasPermission(profile, 'levels.aredl') || !hasPermission(profile, 'levels.place'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let aredl;
  try { aredl = await fetchAredlLevels(); }
  catch (error) { return NextResponse.json({ error: `${error instanceof Error ? error.message : 'Could not reach AREDL.'} No placements were changed.` }, { status: 502 }); }

  const db = createAdminClient();
  const { data, error } = await db.from('levels').select('id,name,creator,placement,aredl_placement').eq('status', 'active').not('placement', 'is', null).order('placement');
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const levels = data ?? [];
  if (!levels.length) return NextResponse.json({ error: 'There are no placed active GAFK levels to sort.' }, { status: 400 });

  const { matches, unmatched } = await matchGafkLevelsToAredl(levels, aredl);
  const processedIds = levels.map((level) => level.id);
  const unmatchedLevels = unmatched.map(({ id, name, creator, reason }) => ({ id, name, creator, reason }));
  if (!matches.size) return NextResponse.json({ matched: 0, unmatched: unmatched.length, ambiguous: unmatched.filter((level) => level.reason === 'creator-mismatch').length, processedIds, unmatchedLevels });

  for (const level of levels) {
    const source = matches.get(level.id);
    if (!source) continue;
    const update = await db.from('levels').update({ aredl_placement: source.position }).eq('id', level.id);
    if (update.error) return NextResponse.json({ error: update.error.message }, { status: 400 });
  }

  const matchedLevels = levels.filter((level) => matches.has(level.id)).sort((a, b) => matches.get(a.id)!.position - matches.get(b.id)!.position);
  const ordered = [...matchedLevels, ...levels.filter((level) => !matches.has(level.id))];
  for (const level of ordered) {
    const update = await db.from('levels').update({ placement: -Number(level.id) }).eq('id', level.id);
    if (update.error) return NextResponse.json({ error: update.error.message }, { status: 400 });
  }
  for (const [index, level] of ordered.entries()) {
    const placement = index + 1;
    const update = await db.from('levels').update({ placement, points: pointsForPlacement(placement) }).eq('id', level.id);
    if (update.error) return NextResponse.json({ error: update.error.message }, { status: 400 });
  }

  await rebuildPlayerPoints();
  return NextResponse.json({ matched: matches.size, unmatched: unmatched.length, ambiguous: unmatched.filter((level) => level.reason === 'creator-mismatch').length, processedIds, unmatchedLevels });
}
