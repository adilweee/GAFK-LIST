'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PlacementForm from '@/components/PlacementForm';
import { updateUnmatchedAredlEntries, type UnmatchedAredlEntry } from '@/components/aredl-unmatched-store';

type PendingLevel = { id: number; gd_level_id: string; name: string; creator: string | null; placement: null };

export default function PendingPlacementQueue({ levels, canAuto }: { levels: PendingLevel[]; canAuto: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();

  async function autoPlace() {
    if (!window.confirm('AREDL matches in the waiting queue will be placed automatically. Their positions will follow AREDL order; unmatched levels will stay in the waiting queue. Continue?')) return;
    setBusy(true);
    try {
      const response = await fetch('/api/admin/placement-queue/auto-place', { method: 'POST' });
      const body = await response.json();
      if (response.ok) {
        updateUnmatchedAredlEntries(body.processedIds ?? [], (body.unmatchedLevels ?? []) as UnmatchedAredlEntry[]);
        setMessage(`Auto-placed ${body.placed} level(s). ${body.unmatched} unmatched level(s) remain waiting.`);
        router.refresh();
      } else setMessage(body.error || 'Could not auto-place levels.');
    } catch { setMessage('Could not reach the server.'); }
    finally { setBusy(false); }
  }

  return <section className="admin-section" id="placement">
    <h2>Placement Queue</h2>
    <p className="muted">Place levels manually, or auto-place the ones that match AREDL by name and creator.</p>
    {canAuto && <button className="btn" type="button" onClick={autoPlace} disabled={busy || levels.length === 0}>
      {busy ? 'Matching and placing…' : 'Auto-place AREDL matches'}
    </button>}
    {message && <p className="muted" role="status">{message}</p>}
    {levels.length === 0 ? <p className="muted">No approved levels are waiting for placement.</p> : <div className="admin-results">
      {levels.map((level) => <article className="card" key={level.id}>
        <b>{level.name}</b><p className="muted">Level ID {level.gd_level_id} · Creator: {level.creator || 'Unknown'}</p>
        <PlacementForm levelId={level.id} currentPlacement={level.placement} />
      </article>)}
    </div>}
  </section>;
}
