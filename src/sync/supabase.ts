import type { SupabaseClient } from '@supabase/supabase-js'
import type { Remote, Stamped } from './engine'

export function supabaseRemote(client: SupabaseClient): Remote {
  return {
    async push(records) {
      const { data, error } = await client.rpc('push_records', { incoming: records })
      if (error) throw error
      return (data as Row[]).map(stamped)
    },
    async pull(after, max) {
      const { data, error } = await client.rpc('pull_records', { after, max_rows: max })
      if (error) throw error
      return (data as Row[]).map(stamped)
    },
  }
}

interface Row {
  kind: string
  key: string
  data: unknown
  updated_at: number | string
  deleted: boolean
  seq: number | string
}

function stamped(row: Row): Stamped {
  return { kind: row.kind, key: row.key, data: row.data, updatedAt: Number(row.updated_at), deleted: row.deleted, seq: Number(row.seq) }
}
