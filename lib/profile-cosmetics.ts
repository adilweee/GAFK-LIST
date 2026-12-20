type CosmeticRecord = { record_type?: string | null; levels?: { placement?: number | null } | null };

export const badges = [
  { id: 'first', name: 'First completion', icon: '★', description: 'Complete one placed level.' },
  { id: 'ten', name: 'Ten completions', icon: '✦', description: 'Complete ten placed levels.' },
  { id: 'twentyfive', name: 'Veteran', icon: '◆', description: 'Complete 25 placed levels.' },
  { id: 'fifty', name: 'Legend', icon: '✪', description: 'Complete 50 placed levels.' },
  { id: 'topten', name: 'Top 10', icon: '♜', description: 'Complete a top 10 level.' },
  { id: 'topone', name: 'List champion', icon: '♛', description: 'Complete the #1 level.' },
] as const;
export const frames = [
  { id: 'none', name: 'None', requires: '' },
  { id: 'amethyst', name: 'Amethyst', requires: '' },
  { id: 'aurora', name: 'Aurora', requires: 'first' },
  { id: 'gold', name: 'Gold', requires: 'ten' },
  { id: 'prism', name: 'Prism', requires: 'topten' },
  { id: 'crown', name: 'Crown', requires: 'topone' },
] as const;
export function earnedBadges(records: CosmeticRecord[]) {
  const completions = records.filter(r => r.record_type !== 'list_percent' && (r.levels?.placement ?? 0) > 0);
  const placement = completions.map(r => r.levels!.placement!);
  const earned = new Set<string>();
  if (completions.length >= 1) earned.add('first');
  if (completions.length >= 10) earned.add('ten');
  if (completions.length >= 25) earned.add('twentyfive');
  if (completions.length >= 50) earned.add('fifty');
  if (placement.some(p => p <= 10)) earned.add('topten');
  if (placement.includes(1)) earned.add('topone');
  return earned;
}
export function availableFrames(earned: Set<string>) {
  return frames.filter(frame => !frame.requires || earned.has(frame.requires));
}
