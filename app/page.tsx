import { createClient } from '@/lib/supabase-server';
import LevelBrowser from '@/components/LevelBrowser';

export default async function Home() {
  const db = await createClient();
  const [{ data: levelsData }, { count: players }, { data: settings }] = await Promise.all([
    db.from('levels').select('id,gd_level_id,name,creator,verifier,placement,points,status,aredl_placement,list_percent_value,records(id,player_id,proof_url,created_at,record_type,progress_percent,profiles(username))').eq('status', 'active').order('placement', { ascending: true }).limit(100),
    db.from('profiles').select('*', { count: 'exact', head: true }),
    db.from('site_settings').select('featured_level_id').eq('id', true).maybeSingle(),
  ]);
  const levels = levelsData ?? [];
  const featured = levels.find((level: any) => level.id === settings?.featured_level_id);
  return <LevelBrowser levels={levels as any[]} players={players ?? 0} initialLevelId={featured?.id ?? null} />;
}
