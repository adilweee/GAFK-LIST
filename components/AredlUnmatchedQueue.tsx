'use client';

import { useEffect, useState } from 'react';
import { dismissUnmatchedAredlEntry, readUnmatchedAredlEntries, subscribeUnmatchedAredlEntries, type UnmatchedAredlEntry } from '@/components/aredl-unmatched-store';

export default function AredlUnmatchedQueue() {
  const [entries, setEntries] = useState<UnmatchedAredlEntry[]>([]);
  useEffect(() => {
    const refresh = () => setEntries(readUnmatchedAredlEntries());
    refresh();
    return subscribeUnmatchedAredlEntries(refresh);
  }, []);
  if (!entries.length) return null;
  return <section className="card aredl-unmatched-box" aria-live="polite">
    <div className="section-heading"><h3>AREDL eşleşmesi gereken leveller</h3><span className="pill">{entries.length}</span></div>
    <p className="muted">Manuel eşleştirme veya kontrolünü yaptıktan sonra ilgili düğmeye bas; kayıt bu listeden kalkar.</p>
    <div className="aredl-unmatched-list">{entries.map((entry) => <article className="aredl-unmatched-row" key={entry.id}>
      <div><b>{entry.name}</b><div className="muted">Creator: {entry.creator || 'Unknown'} · {entry.reason === 'not-found' ? 'AREDL’de ad eşleşmesi yok' : 'Creator doğrulanamadı veya birden fazla olasılık var'}</div></div>
      <button className="btn secondary" onClick={() => dismissUnmatchedAredlEntry(entry.id)}>Manually matched ✓</button>
    </article>)}</div>
  </section>;
}
