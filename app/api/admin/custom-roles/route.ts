import { NextResponse } from 'next/server';
import { currentProfile } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { validateRole } from '@/lib/role-validation';
import { logActivity } from '@/lib/activity';

export async function POST(req: Request) {
  const owner = await currentProfile();
  if (owner?.role !== 'owner') return NextResponse.json({ error: 'Owner only.' }, { status: 403 });
  const role = validateRole(await req.json());
  if (!role) return NextResponse.json({ error: 'Invalid role name or permissions.' }, { status: 400 });
  const { data, error } = await createAdminClient().from('custom_roles').insert(role).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await logActivity(owner.id, 'created role', 'role', data.id, role.name);
  return NextResponse.json({ role: data });
}
