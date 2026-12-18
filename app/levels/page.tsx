import { createClient } from '@/lib/supabase-server';
import LevelBrowser from '@/components/LevelBrowser';

export default async function Levels() {
  const db = await createClient();
  const [{ data }, { count }] = await Promise.all([
    db.from('levels').select('id,gd_level_id,name,creator,verifier,placement,points,status,aredl_placement,list_percent_value,records(id,player_id,proof_url,created_at,record_type,progress_percent,profiles(username))').eq('status', 'active').order('placement', { ascending: true }).limit(500),
    db.from('profiles').select('*', { count: 'exact', head: true }),
  ]);
  return <LevelBrowser levels={(data ?? []) as any[]} players={count ?? 0} />;
}
