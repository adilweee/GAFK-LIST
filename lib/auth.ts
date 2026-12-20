import { createClient } from './supabase-server';
import { createAdminClient } from './supabase-admin';
import { legacyModeratorPermissions, permissionNames } from './permissions';
export const internalEmail=(username:string)=>`${username.toLowerCase()}@${process.env.GAFK_INTERNAL_EMAIL_DOMAIN || 'users.gafk.local'}`;
export async function currentProfile(){
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return null;
  const admin=createAdminClient();
  const {data}=await admin.from('profiles').select('*').eq('id',user.id).single();
  const ownerUsername=process.env.OWNER_USERNAME?.trim().toLowerCase();
  let profile=data;
  if(data&&ownerUsername&&data.username.toLowerCase()===ownerUsername&&data.role!=='owner'){
    const {data:updated}=await admin.from('profiles').update({role:'owner'}).eq('id',user.id).select().single();
    profile=updated??data;
  }
  if(!profile) return null;
  if(profile.role==='owner') return {...profile,permissions:permissionNames};
  const [{data:assigned},{data:moderator}]=await Promise.all([
    admin.from('profile_custom_roles').select('custom_roles(permissions)').eq('profile_id',profile.id),
    profile.role==='moderator'
      ? admin.from('custom_roles').select('permissions').eq('builtin_key','moderator').maybeSingle()
      : Promise.resolve({data:null}),
  ]);
  const permissions=new Set<string>(profile.role==='moderator' ? moderator?.permissions??legacyModeratorPermissions : []);
  for(const entry of assigned??[]){
    const role=entry.custom_roles as unknown as {permissions:string[]}|null;
    for(const permission of role?.permissions??[]) if(permissionNames.includes(permission)) permissions.add(permission);
  }
  return {...profile,permissions:[...permissions]};
}
export async function requireRole(roles:string[]){
  const p=await currentProfile();
  if(!p || !roles.includes(p.role)) throw new Error('FORBIDDEN');
  return p;
}
