import { permissionNames } from './permissions';
export function validateRole(body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const { name, permissions } = body as { name?: unknown; permissions?: unknown };
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 40 ||
      !Array.isArray(permissions) || permissions.some(p => typeof p !== 'string' || !permissionNames.includes(p))) return null;
  return { name: name.trim(), permissions: [...new Set<string>(permissions)] };
}
