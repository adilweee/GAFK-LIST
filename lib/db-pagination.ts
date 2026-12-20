export async function allRows(query: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>) {
  const rows: any[] = [];
  for (let from=0; ; from+=500) {
    const { data, error } = await query(from,from+499);
    if (error) return { data: rows, error };
    rows.push(...(data??[]));
    if (!data || data.length<500) return { data: rows, error: null };
  }
}
