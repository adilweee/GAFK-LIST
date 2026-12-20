'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { youtubeEmbed, youtubeThumbnail } from '@/lib/youtube';

type RecordItem = {
  id: number;
  proof_url: string;
  created_at: string;
  record_type?: string;
  progress_percent?: number;
  profiles?: { username: string } | null;
};

type Level = {
  id: number;
  gd_level_id: string;
  name: string;
  creator: string | null;
  verifier: string | null;
  placement: number | null;
  points: number;
  status: string;
  aredl_placement?: number | null;
  list_percent_value?: number;
  records?: RecordItem[];
};

function verifierProof(level: Level) {
  const records = [...(level.records ?? [])].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const verifierRecord = level.verifier
    ? records.find((record) => record.profiles?.username?.toLowerCase() === level.verifier?.toLowerCase())
    : null;
  return verifierRecord ?? records[0] ?? null;
}

export default function LevelBrowser({ levels, players, initialLevelId }: { levels: Level[]; players: number; initialLevelId?: number | null }) {
  const [selectedId, setSelectedId] = useState<number | null>(initialLevelId ?? levels[0]?.id ?? null);
  const selected = levels.find((level) => level.id === selectedId) ?? levels[0] ?? null;
  const ordered = useMemo(() => [...levels].sort((a, b) => (a.placement ?? Number.MAX_SAFE_INTEGER) - (b.placement ?? Number.MAX_SAFE_INTEGER)), [levels]);
  const proof = selected ? verifierProof(selected) : null;
  const thumbnail = youtubeThumbnail(proof?.proof_url);
  const video = youtubeEmbed(proof?.proof_url);

  return <main className="page-list">
    <div className="mobile-level-picker-wrap">
      <label htmlFor="mobile-level-picker">Choose a level</label>
      <select id="mobile-level-picker" className="mobile-level-picker" value={selected?.id ?? ''} onChange={(event) => setSelectedId(Number(event.target.value))}>
        {ordered.map((level) => <option key={level.id} value={level.id}>{level.placement ? `#${level.placement} · ` : ''}{level.name} · {level.creator || 'Unknown creator'}</option>)}
      </select>
    </div>
    <section className="list-container" aria-label="Level list">
      <div className="section-heading"><h2>GAFK List</h2><span className="type-label-sm">{ordered.length} levels</span></div>
      {ordered.length === 0 ? <p className="empty-state">No levels placed yet.</p> : <div className="list-scroll"><table className="template-list"><tbody>
        {ordered.map((level) => {
          const levelProof = verifierProof(level);
          const image = youtubeThumbnail(levelProof?.proof_url);
          return <tr key={level.id} className={selected?.id === level.id ? 'active' : ''}>
            <td className="rank">{level.placement ? `#${level.placement}` : '—'}</td>
            <td className="level"><button type="button" className="level-choice" aria-pressed={selected?.id === level.id} onClick={() => setSelectedId(level.id)}>
              <span className="level-mini-thumb">{image ? <img src={image} alt={`${level.name} video thumbnail`} /> : <span>GAFK</span>}</span>
              <span className="level-choice-copy"><b>{level.name}</b><small>{level.creator || 'Unknown creator'}</small></span>
            </button></td>
            <td className="points">{level.points}</td>
          </tr>;
        })}
      </tbody></table></div>}
      <div className="list-footer"><Link href="/legacy">Legacy list</Link><Link href="/list-percent">List% records</Link></div>
    </section>

    <section className="level-container" aria-live="polite">
      {selected ? <article className="selected-level">
        <div className="level-title"><span className="type-label-sm">{selected.placement ? `#${selected.placement}` : 'Unplaced'}</span><h1>{selected.name}</h1></div>
        <div className="level-authors"><span>CREATOR<b>{selected.creator || 'Unknown'}</b></span><span>VERIFIER<b>{selected.verifier || '—'}</b></span></div>
        {video ? <iframe className="level-video" src={video} title={`${selected.name} verifier proof${proof?.profiles?.username ? ` by ${proof.profiles.username}` : ''}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <div className="level-video video-placeholder">{thumbnail ? <img src={thumbnail} alt={`${selected.name} video thumbnail`} /> : <span>Verifier video will appear here</span>}</div>}
        {proof && <p className="proof-caption">Verifier proof{proof.profiles?.username ? ` · ${proof.profiles.username}` : ''} · <a href={proof.proof_url} target="_blank" rel="noreferrer">Open on YouTube</a></p>}
        <ul className="level-stats"><li><span>GAFK POINTS</span><b>{selected.points}</b></li><li><span>AREDL RANK</span><b>{selected.aredl_placement ? `#${selected.aredl_placement}` : '—'}</b></li><li><span>LIST%</span><b>{selected.list_percent_value ?? 0}%</b></li></ul>
        <section className="records-section"><div className="section-heading"><h2>Records</h2><span className="type-label-sm">{selected.records?.length ?? 0}</span></div>
          {(selected.records ?? []).length ? <table className="records-table"><tbody>{selected.records!.map((record) => <tr key={record.id ?? record.proof_url}><td>{record.profiles?.username || 'Unknown player'}</td><td>{record.record_type === 'list_percent' ? `${record.progress_percent ?? 0}%` : '100%'}</td><td><a href={record.proof_url} target="_blank" rel="noreferrer">Proof</a></td></tr>)}</tbody></table> : <p className="muted">No records yet.</p>}
        </section>
        <Link className="level-more" href={`/levels/${selected.id}`}>Level details and history →</Link>
      </article> : <p className="empty-state">Select a level to view its records.</p>}
    </section>

    <aside className="meta-container">
      <section className="meta-block"><h3>About GAFK</h3><p>A community-driven Geometry Dash difficulty list. Browse levels, watch verifier proofs and follow player records.</p></section>
      <section className="meta-block"><h3>List stats</h3><ul className="meta-stats"><li><span>ACTIVE LEVELS</span><b>{ordered.length}</b></li><li><span>PLAYERS</span><b>{players}</b></li><li><span>MAX POINTS</span><b>1000</b></li></ul></section>
      <section className="meta-block meta-links"><h3>Explore</h3><Link href="/leaderboard">Leaderboard</Link><Link href="/search">Search levels</Link><Link href="/compare">Compare levels</Link><Link href="/rules">Rules</Link></section>
      <footer className="template-credit">Layout inspired by <a href="https://tsl.pages.dev/" target="_blank" rel="noreferrer">The Shitty List template</a>.</footer>
    </aside>
  </main>;
}
