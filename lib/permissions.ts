export const permissionGroups = [
  { name: 'Levels', items: [
    ['levels.place', 'Place and reorder levels'],
    ['levels.aredl', 'Edit AREDL ranks and match levels'],
    ['levels.edit', 'Edit list percentage'],
    ['levels.verifier', 'Choose level verifiers'],
    ['levels.delete', 'Delete levels'],
    ['levels.feature', 'Feature a level'],
  ] },
  { name: 'Community', items: [
    ['submissions.review', 'Approve or reject submissions'],
    ['records.manage', 'Delete records'],
    ['reports.resolve', 'Resolve reports'],
    ['users.ban', 'Ban or unban users'],
    ['announcements.manage', 'Publish and delete announcements'],
  ] },
  { name: 'Site', items: [
    ['points.recalculate', 'Recalculate points'],
    ['site.maintenance', 'Toggle maintenance'],
    ['site.reset', 'Request site refresh'],
    ['snapshots.create', 'Create list snapshots'],
  ] },
] as const;

export const permissionNames: string[] = permissionGroups.flatMap(group => group.items.map(item => item[0]));
export const legacyModeratorPermissions = ['levels.place', 'levels.aredl', 'levels.edit', 'reports.resolve'];
export function hasPermission(profile: { role: string; permissions?: string[] } | null | undefined, permission: string) {
  return !!profile && (profile.role === 'owner' || !!profile.permissions?.includes(permission));
}
export function canAccessAdmin(profile: { role: string; permissions?: string[] } | null | undefined) {
  return !!profile && (profile.role === 'owner' || !!profile.permissions?.some(p => permissionNames.includes(p)));
}
