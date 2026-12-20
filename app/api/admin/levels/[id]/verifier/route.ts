import { hasPermission } from '@/lib/permissions';
import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { logActivity } from '@/lib/activity';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await currentProfile();
  if (!owner || hasPermission(owner, 'levels.verifier') === false) return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const { id } = await params;
  const body = await request.json();
  if (typeof body.verifier !== 'string') return NextResponse.json({ error: 'Invalid verifier.' }, { status: 400 });
  const db = createAdminClient();
  const { data: level } = await db.from('levels').select('id,name').eq('id', id).maybeSingle();
  if (!level) return NextResponse.json({ error: 'Level not found.' }, { status: 404 });
  let verifier: string | null = body.verifier.trim() || null;
  if (verifier) {
    const { data: levelRecords, error } = await db.from('records').select('profiles!records_player_id_fkey(username)').eq('level_id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    const matchingProfile = (levelRecords ?? []).map((record) => record.profiles as { username?: string } | null).find((profile) => profile?.username?.toLowerCase() === verifier!.toLowerCase());
    if (!matchingProfile?.username) return NextResponse.json({ error: 'Choose a player who has a record on this level.' }, { status: 400 });
    verifier = matchingProfile.username;
  }
  const { error } = await db.from('levels').update({ verifier }).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await logActivity(owner.id, 'changed level verifier', 'level', id, `${level.name}: ${verifier || 'none'}`);
  return NextResponse.json({ ok: true });
}
