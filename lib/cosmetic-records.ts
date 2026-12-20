import { createAdminClient } from './supabase-admin';
export async function cosmeticRecords(userId: string) {
  const db = createAdminClient();
  const records: { record_type: string; levels: { placement: number | null } | null }[] = [];
  for (let offset=0; ; offset+=500) {
    const { data, error } = await db.from('records').select('record_type,levels!inner(placement)')
      .eq('player_id',userId).eq('record_type','completion').not('levels.placement','is',null)
      .order('id').range(offset,offset+499);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    records.push(...data as unknown as typeof records);
    if (data.length<500) break;
  }
  return records;
}
