import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { validateRole } from '@/lib/role-validation';
import { logActivity } from '@/lib/activity';
type Context = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, { params }: Context) {
  const owner = await currentProfile();
  if (owner?.role !== 'owner') return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const role = validateRole(await req.json());
  if (!role) return NextResponse.json({ error: 'Invalid role name or permissions.' }, { status: 400 });
  const { id } = await params;
  const { error } = await createAdminClient().from('custom_roles').update(role).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await logActivity(owner.id, 'updated role', 'role', id, role.name);
  return NextResponse.json({ ok: true });
}
export async function DELETE(_: Request, { params }: Context) {
  const owner = await currentProfile();
  if (owner?.role !== 'owner') return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const { id } = await params;
  const db = createAdminClient();
  const { data: role } = await db.from('custom_roles').select('builtin_key').eq('id', id).maybeSingle();
  if (!role || role.builtin_key) return NextResponse.json({ error: 'Built-in roles cannot be deleted.' }, { status: 400 });
  const { error } = await db.from('custom_roles').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await logActivity(owner.id, 'deleted role', 'role', id);
  return NextResponse.json({ ok: true });
}
