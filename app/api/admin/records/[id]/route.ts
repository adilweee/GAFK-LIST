import { hasPermission } from '@/lib/permissions';
import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { rebuildPlayerPoints } from '@/lib/points';
import { logActivity } from '@/lib/activity';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await currentProfile();
  if (!owner || hasPermission(owner, 'records.manage') === false) return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const { id } = await params;
  const db = createAdminClient();
  const { data: record } = await db.from('records').select('id,level_id,player_id,profiles!records_player_id_fkey(username),levels!records_level_id_fkey(name,verifier)').eq('id', id).maybeSingle();
  if (!record) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
  const username = (record.profiles as { username?: string } | null)?.username;
  const level = record.levels as { name?: string; verifier?: string | null } | null;
  if (username && level?.verifier?.toLowerCase() === username.toLowerCase()) {
    const { error } = await db.from('levels').update({ verifier: null }).eq('id', record.level_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  const { error } = await db.from('records').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await rebuildPlayerPoints();
  await logActivity(owner.id, 'deleted record', 'record', id, `${username || 'Unknown player'} · ${level?.name || 'Unknown level'}`);
  return NextResponse.json({ ok: true });
}
