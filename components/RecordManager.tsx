'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { youtubeThumbnail } from '@/lib/youtube';

type RecordItem = {
  id: number;
  level_id: number;
  player_id: string;
  proof_url: string;
  record_type: string;
  progress_percent: number;
  created_at: string;
  profiles: { username: string } | null;
  levels: { name: string; verifier: string | null } | null;
};

export default function RecordManager({ records }: { records: RecordItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | number | null>(null);
  const [message, setMessage] = useState('');
  const verifiers = new Map<number, string[]>();
  for (const record of records) {
    if (!verifiers.has(record.level_id)) verifiers.set(record.level_id, []);
    const username = record.profiles?.username;
    if (username && !verifiers.get(record.level_id)!.some((name) => name.toLowerCase() === username.toLowerCase())) {
      verifiers.get(record.level_id)!.push(username);
    }
  }

  async function setVerifier(levelId: number, verifier: string) {
    setBusy(`verifier-${levelId}`);
    const response = await fetch(`/api/admin/levels/${levelId}/verifier`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ verifier }),
    });
    const body = await response.json();
    setBusy(null);
    setMessage(response.ok ? 'Verifier updated.' : body.error || 'Verifier could not be updated.');
    if (response.ok) router.refresh();
  }

  async function deleteRecord(record: RecordItem) {
    const username = record.profiles?.username || 'this player';
    if (!window.confirm(`Delete ${username}'s record for ${record.levels?.name || 'this level'}?`)) return;
    setBusy(record.id);
    const response = await fetch(`/api/admin/records/${record.id}`, { method: 'DELETE' });
    const body = await response.json();
    setBusy(null);
    setMessage(response.ok ? 'Record deleted.' : body.error || 'Record could not be deleted.');
    if (response.ok) router.refresh();
  }

  return <section className="admin-section" id="records">
    <h2>Record Management</h2>
    <p className="muted">Review submitted proofs, remove records, and choose a verifier from players with a record on that level. The selected verifier’s video supplies the level thumbnail.</p>
    {records.length === 0 ? <p className="muted">No records to manage.</p> : <div className="card">
      {records.map((record) => {
        const choices = verifiers.get(record.level_id) ?? [];
        const thumbnail = youtubeThumbnail(record.proof_url);
        return <article className="comment" key={record.id}>
          <div className="grid cards" style={{ alignItems: 'center' }}>
            <div>{thumbnail && <img src={thumbnail} alt="Record video thumbnail" style={{ width: 150, borderRadius: 8 }} />}</div>
            <div><b>{record.levels?.name || 'Unknown level'}</b><p className="muted">{record.profiles?.username || 'Unknown player'} · {record.record_type === 'list_percent' ? `${record.progress_percent}% List%` : 'Completion'} · {new Date(record.created_at).toLocaleDateString()}</p><a href={record.proof_url} target="_blank" rel="noreferrer">Watch proof</a></div>
            <div><label className="muted" htmlFor={`verifier-${record.level_id}`}>Level verifier</label><select id={`verifier-${record.level_id}`} className="select" disabled={busy === `verifier-${record.level_id}`} value={choices.find((name) => name.toLowerCase() === (record.levels?.verifier || '').toLowerCase()) || ''} onChange={(event) => setVerifier(record.level_id, event.target.value)}><option value="">No verifier selected</option>{choices.map((name) => <option key={name} value={name}>{name}</option>)}</select></div>
            <button className="btn danger" disabled={busy === record.id} onClick={() => deleteRecord(record)}>Delete record</button>
          </div>
        </article>;
      })}
      {records.length === 300 && <p className="muted">Showing the 300 most recent records.</p>}
      {message && <p className="muted" role="status">{message}</p>}
    </div>}
  </section>;
}
