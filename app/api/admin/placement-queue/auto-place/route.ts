import { hasPermission } from '@/lib/permissions';
import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { fetchAredlLevels, matchGafkLevelsToAredl } from '@/lib/aredl-matching';
import { logActivity, notify } from '@/lib/activity';
import { discordNotice } from '@/lib/discord';
import { pointsForPlacement, rebuildPlayerPoints } from '@/lib/points';
import { createAdminClient } from '@/lib/supabase-admin';

export async function POST() {
  const profile = await currentProfile();
  if (!profile || (!hasPermission(profile, 'levels.place') || !hasPermission(profile, 'levels.aredl'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let aredl;
  try { aredl = await fetchAredlLevels(); }
  catch (error) { return NextResponse.json({ error: `${error instanceof Error ? error.message : 'Could not reach AREDL.'} No placements were changed.` }, { status: 502 }); }

  const db = createAdminClient();
  const [{ data: waiting, error: waitingError }, { data: current, error: currentError }] = await Promise.all([
    db.from('levels').select('id,gd_level_id,name,creator,placement,aredl_placement').eq('status', 'active').is('placement', null).order('created_at'),
    db.from('levels').select('id,name,creator,placement,aredl_placement').eq('status', 'active').not('placement', 'is', null).order('placement'),
  ]);
  if (waitingError || currentError) return NextResponse.json({ error: waitingError?.message || currentError?.message }, { status: 400 });
  const queue = waiting ?? [];
  const placed = current ?? [];
  const processedIds = queue.map((level) => level.id);
  if (!queue.length) return NextResponse.json({ placed: 0, unmatched: 0, processedIds, unmatchedLevels: [] });

  const { matches, unmatched } = await matchGafkLevelsToAredl([...placed, ...queue], aredl);
  const queueMatches = queue.filter((level) => matches.has(level.id)).sort((a, b) => matches.get(a.id)!.position - matches.get(b.id)!.position);
  const unmatchedLevels = unmatched.filter((level) => processedIds.includes(level.id)).map(({ id, name, creator, reason }) => ({ id, name, creator, reason }));
  if (!queueMatches.length) return NextResponse.json({ placed: 0, unmatched: queue.length, processedIds, unmatchedLevels });

  for (const level of [...placed, ...queue]) {
    const source = matches.get(level.id);
    if (!source) continue;
    const result = await db.from('levels').update({ aredl_placement: source.position }).eq('id', level.id);
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  const ordered = [...placed];
  for (const level of queueMatches) {
    const sourcePosition = matches.get(level.id)!.position;
    const insertAt = ordered.findIndex((placedLevel) => (matches.get(placedLevel.id)?.position ?? Number.POSITIVE_INFINITY) > sourcePosition);
    ordered.splice(insertAt < 0 ? ordered.length : insertAt, 0, level);
  }

  for (const level of ordered) {
    const result = await db.from('levels').update({ placement: -Number(level.id) }).eq('id', level.id);
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 });
  }
  for (const [index, level] of ordered.entries()) {
    const placement = index + 1;
    const result = await db.from('levels').update({ placement, points: pointsForPlacement(placement), updated_at: new Date().toISOString() }).eq('id', level.id);
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  const levelIds = queueMatches.map((level) => level.id);
  const { data: submissions } = await db.from('submissions').select('id,submitter_id,level_id,level_name').in('level_id', levelIds).eq('status', 'approved');
  for (const submission of submissions ?? []) {
    await db.from('submissions').update({ status: 'placed' }).eq('id', submission.id);
    await notify(submission.submitter_id, 'Level placed', `${submission.level_name} was automatically placed using its AREDL match.`, `/levels/${submission.level_id}`);
  }
  await logActivity(profile.id, 'auto-placed AREDL matches', 'level', undefined, `${queueMatches.length} waiting level(s) placed.`);
  await discordNotice(`${queueMatches.length} waiting GAFK level(s) were automatically placed from AREDL matches.`);
  await rebuildPlayerPoints();
  return NextResponse.json({ placed: queueMatches.length, unmatched: queue.length - queueMatches.length, processedIds, unmatchedLevels });
}
