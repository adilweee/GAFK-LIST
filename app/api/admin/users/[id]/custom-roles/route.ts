import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { logActivity } from '@/lib/activity';
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await currentProfile();
  if (owner?.role !== 'owner') return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const { id } = await params;
  const { roleIds } = await req.json();
  if (!Array.isArray(roleIds) || roleIds.some(id => typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))
    return NextResponse.json({ error: 'Invalid roles.' }, { status: 400 });
  const { error } = await createAdminClient().rpc('set_profile_custom_roles', { target_id: id, role_ids: roleIds });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await logActivity(owner.id, 'assigned roles', 'user', id);
  return NextResponse.json({ ok: true });
}
