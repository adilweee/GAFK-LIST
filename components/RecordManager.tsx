'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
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

export default function RecordManager({ records, canDelete, canEdit }: { records: RecordItem[]; canDelete: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | number | null>(null);
  const [message, setMessage] = useState('');
  const levels = useMemo(() => {
    const unique = new Map<number, string>();
    for (const record of records) unique.set(record.level_id, record.levels?.name || `Level ${record.level_id}`);
    return [...unique.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [records]);
  const activeLevelId = levels.some((level) => level.id === selectedLevelId) ? selectedLevelId! : levels[0]?.id;
  const levelRecords = records.filter((record) => record.level_id === activeLevelId);
  const level = levelRecords[0]?.levels;
  const verifierChoices = [...new Set(levelRecords.map((record) => record.profiles?.username).filter((name): name is string => !!name))];

  async function setVerifier(verifier: string) {
    if (!activeLevelId) return;
    setBusy('verifier');
    const response = await fetch(`/api/admin/levels/${activeLevelId}/verifier`, {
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
    <p className="muted">Select a level to review all its records, remove individual records, and choose its verifier. The verifier’s video is used for the level thumbnail.</p>
    {records.length === 0 ? <p className="muted">No records to manage.</p> : <div className="card">
      <label className="muted" htmlFor="record-level-select">Level</label>
      <select id="record-level-select" className="select" value={activeLevelId ?? ''} onChange={(event) => { setSelectedLevelId(Number(event.target.value)); setMessage(''); }}>
        {levels.map((item) => <option key={item.id} value={item.id}>{item.name} · {records.filter((record) => record.level_id === item.id).length} records</option>)}
      </select>
      {level && <>
        <h3>{level.name}</h3>
        {canEdit && <div style={{ maxWidth: 360, marginBottom: 16 }}>
          <label className="muted" htmlFor="level-verifier-select">Verifier</label>
          <select id="level-verifier-select" className="select" disabled={busy === 'verifier'} value={verifierChoices.find((name) => name.toLowerCase() === (level.verifier || '').toLowerCase()) || ''} onChange={(event) => setVerifier(event.target.value)}>
            <option value="">No verifier selected</option>
            {verifierChoices.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>}
        {levelRecords.map((record) => {
          const thumbnail = youtubeThumbnail(record.proof_url);
          return <article className="comment" key={record.id}>
            <div className="grid cards" style={{ alignItems: 'center' }}>
              <div>{thumbnail && <img src={thumbnail} alt="Record video thumbnail" style={{ width: 150, borderRadius: 8 }} />}</div>
              <div><b>{record.profiles?.username || 'Unknown player'}</b><p className="muted">{record.record_type === 'list_percent' ? `${record.progress_percent}% List%` : 'Completion'} · {new Date(record.created_at).toLocaleDateString()}</p><a href={record.proof_url} target="_blank" rel="noreferrer">Watch proof</a></div>
              {canDelete && <button className="btn danger" disabled={busy === record.id} onClick={() => deleteRecord(record)}>Delete record</button>}
            </div>
          </article>;
        })}
      </>}
      {message && <p className="muted" role="status">{message}</p>}
    </div>}
  </section>;
}
