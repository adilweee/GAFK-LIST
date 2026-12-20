'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import PlacementForm from '@/components/PlacementForm';
import { updateUnmatchedAredlEntries, type UnmatchedAredlEntry } from '@/components/aredl-unmatched-store';
import AredlUnmatchedQueue from '@/components/AredlUnmatchedQueue';

type Level = { id: number; name: string; creator: string | null; placement: number; points: number; aredl_placement: number | null; list_percent_value: number };

export default function PlacedLevelManager({ levels, permissions, owner }: { levels: Level[]; permissions: string[]; owner: boolean }) {
  const can = (p: string) => owner || permissions.includes(p);
  const [search, setSearch] = useState(''); const [message, setMessage] = useState(''); const [deleting, setDeleting] = useState<number | null>(null); const [ranking, setRanking] = useState(false); const [sortingSaved, setSortingSaved] = useState(false); const router = useRouter();
  const shown = useMemo(() => levels.filter((level) => `${level.name} ${level.creator ?? ''} ${level.placement} ${level.aredl_placement ?? ''}`.toLowerCase().includes(search.toLowerCase())).slice(0, 100), [levels, search]);
  async function remove(level: Level) { if (!window.confirm(`${level.name} levelini kalıcı olarak silmek istiyor musun?`)) return; setDeleting(level.id); const response = await fetch(`/api/levels/${level.id}`, { method: 'DELETE' }); const body = await response.json(); setDeleting(null); setMessage(response.ok ? 'Level deleted; placements and points updated.' : body.error || 'Level could not be deleted.'); if (response.ok) window.location.reload(); }
  async function saveAredl(level: Level, value: string) { const aredlPlacement = value ? Number(value) : null; const response = await fetch(`/api/levels/${level.id}/aredl`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ aredlPlacement }) }); const body = await response.json(); setMessage(response.ok ? 'AREDL placement saved.' : body.error || 'AREDL placement could not be saved.'); }
  async function saveListPercent(level: Level, value: string) { const response = await fetch(`/api/levels/${level.id}/list-percent`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: Number(value) }) }); const body = await response.json(); setMessage(response.ok ? 'List% value saved.' : body.error || 'List% could not be saved.'); }
  async function autoRank() {
    if (!window.confirm('Match placed GAFK levels to the current AREDL list by name and creator, then apply AREDL order? Unmatched levels will stay below matched levels in their current order.')) return;
    setRanking(true);
    try {
      const response = await fetch('/api/admin/aredl-rank', { method: 'POST' }); const body = await response.json();
      if (response.ok) {
        updateUnmatchedAredlEntries(body.processedIds ?? [], (body.unmatchedLevels ?? []) as UnmatchedAredlEntry[]);
        setMessage(`Matched ${body.matched} levels. ${body.unmatched} unmatched levels (${body.ambiguous} creator matches to check) are listed in the box below.`);
        router.refresh();
      } else setMessage(body.error || 'Auto-rank failed.');
    } catch { setMessage('Could not reach the server.'); }
    finally { setRanking(false); }
  }
  async function sortBySavedAredl() {
    if (!window.confirm('Sort placed levels using the AREDL placement values currently saved in their fields? Levels without a rank will stay at the bottom in their current order.')) return;
    setSortingSaved(true);
    try {
      const response = await fetch('/api/admin/aredl-rank/saved', { method: 'POST' }); const body = await response.json();
      setMessage(response.ok ? `Sorted ${body.ranked} ranked levels by saved AREDL placement.` : body.error || 'Could not sort by saved AREDL placements.');
      if (response.ok) router.refresh();
    } catch { setMessage('Could not reach the server.'); }
    finally { setSortingSaved(false); }
  }
  async function feature(level:Level){const response=await fetch('/api/admin/featured',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({levelId:level.id})});const body=await response.json();setMessage(response.ok?`${level.name} is now featured.`:body.error||'Could not set featured level.');}
  return <section className="admin-section" id="placed-levels"><h2>Manual & AREDL Placement</h2><p className="muted">Match by level name and creator from live AREDL data, or sort using saved AREDL ranks. Manual placement is still available on each level.</p>{can("levels.aredl") && can("levels.place") && <div className="placement-actions"><button className="btn" onClick={autoRank} disabled={ranking}>{ranking ? 'Matching AREDL levels…' : 'Match names and auto-rank from AREDL'}</button><button className="btn secondary" onClick={sortBySavedAredl} disabled={sortingSaved}>{sortingSaved ? 'Sorting…' : 'Sort by saved AREDL placements'}</button></div>}{can("levels.aredl") && <AredlUnmatchedQueue />}<input className="input admin-search" placeholder="Search level, creator, GAFK or AREDL placement…" value={search} onChange={(event) => setSearch(event.target.value)} />
    <div className="admin-results">{shown.map((level) => <article className="card" key={level.id}><b>#{level.placement} — {level.name}</b><p className="muted">{level.creator || 'Unknown creator'} · {level.points} pts</p>{can("levels.aredl") && <><label className="muted">AREDL placement</label><input className="input placement-input" type="number" min="1" defaultValue={level.aredl_placement ?? ''} onBlur={(event) => saveAredl(level, event.target.value)} /></>} {can("levels.edit") && <><label className="muted">Level List% value</label><input className="input placement-input" type="number" min="0" max="100" defaultValue={level.list_percent_value} onBlur={(event) => saveListPercent(level, event.target.value)} /></>} {can("levels.place") && <PlacementForm levelId={level.id} currentPlacement={level.placement} />} {can("levels.feature") && <button className="btn secondary" onClick={() => feature(level)}>Feature level</button>} {can("levels.delete") && <button className="btn secondary" disabled={deleting === level.id} onClick={() => remove(level)}>Delete level</button>}</article>)}{shown.length === 0 && <p className="muted">No matching placed levels.</p>}{message && <p className="muted">{message}</p>}</div>
  </section>;
}
