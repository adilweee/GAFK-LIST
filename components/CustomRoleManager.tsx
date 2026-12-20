'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { permissionGroups } from '@/lib/permissions';
type Role = { id: string; name: string; permissions: string[]; builtin_key: string | null };
type Player = { id: string; username: string; role: string };
export default function CustomRoleManager({ roles, players, assignments, ready }: {
  roles: Role[]; players: Player[]; assignments: { profile_id: string; role_id: string }[]; ready: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [userId, setUserId] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  function edit(role?: Role) { setEditing(role?.id ?? 'new'); setName(role?.name ?? ''); setPermissions(role?.permissions ?? []); setMessage(''); }
  async function request(url: string, method: string, body?: unknown) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const result = await response.json();
      setMessage(response.ok ? 'Saved.' : result.error || 'Could not save.');
      if (response.ok) { router.refresh(); return true; }
    } catch { setMessage('Could not reach the server.'); }
    finally { setBusy(false); }
    return false;
  }
  function selectUser(id: string) {
    setUserId(id);
    const ids = assignments.filter(a => a.profile_id === id).map(a => a.role_id);
    if (players.find(p => p.id === id)?.role === 'moderator') {
      const builtin = roles.find(r => r.builtin_key === 'moderator');
      if (builtin) ids.push(builtin.id);
    }
    setSelected([...new Set(ids)]);
  }
  if (!ready) return <section className="card" id="roles"><h2>Roles & permissions</h2><p>Apply migration 006_roles_and_cosmetics.sql in Supabase to enable role management.</p></section>;
  return <section className="admin-section" id="roles">
    <h2>Roles & permissions</h2><p className="muted">Owner only. Users can have multiple roles. Owner access cannot be granted through a custom role.</p>
    <div className="card">
      <button className="btn" onClick={() => edit()}>Create role</button>
      {roles.map(role => <div className="comment" key={role.id}><b>{role.name}</b> · {role.permissions.length} permissions{' '}
        <button className="btn secondary" onClick={() => edit(role)}>Edit</button>{' '}
        {!role.builtin_key && <button className="btn danger" disabled={busy} onClick={async () => {
          if (window.confirm(`Delete ${role.name} and remove it from all users?`)) await request(`/api/admin/custom-roles/${role.id}`, 'DELETE');
        }}>Delete</button>}</div>)}
      {editing && <div className="comment"><h3>{editing === 'new' ? 'New role' : 'Edit role'}</h3>
        <label>Role name<input className="input" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>
        {permissionGroups.map(group => <fieldset className="permission-group" key={group.name}><legend>{group.name}</legend>
          {group.items.map(([id, label]) => <label key={id}><input type="checkbox" checked={permissions.includes(id)} onChange={e => setPermissions(prev => e.target.checked ? [...prev, id] : prev.filter(p => p !== id))} /> {label}</label>)}
        </fieldset>)}
        <button className="btn" disabled={busy} onClick={async () => {
          const ok = await request(editing === 'new' ? '/api/admin/custom-roles' : `/api/admin/custom-roles/${editing}`, editing === 'new' ? 'POST' : 'PATCH', { name, permissions });
          if (ok) setEditing(null);
        }}>Save role</button>{' '}<button className="btn secondary" onClick={() => setEditing(null)}>Cancel</button>
      </div>}
    </div>
    <div className="card"><h3>Assign roles</h3>
      <select className="select" value={userId} onChange={e => selectUser(e.target.value)}><option value="">Select a user</option>
        {players.filter(p => p.role !== 'owner').map(p => <option key={p.id} value={p.id}>{p.username}</option>)}
      </select>
      {userId && <><div className="permission-group">{roles.map(role => <label key={role.id}><input type="checkbox" checked={selected.includes(role.id)} onChange={e => setSelected(prev => e.target.checked ? [...prev, role.id] : prev.filter(id => id !== role.id))} /> {role.name}</label>)}</div>
        <button className="btn" disabled={busy} onClick={() => request(`/api/admin/users/${userId}/custom-roles`, 'POST', { roleIds: selected })}>Save assignments</button></>}
    </div>
    {message && <p role="status">{message}</p>}
  </section>;
}
