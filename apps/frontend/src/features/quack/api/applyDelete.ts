import type { Quack, Tombstone } from "@/features/quack/api/quackSchemas"

// What the feed looks like once `id` is deleted, mirroring the server
// (docs/adr/0001): a quack with replies becomes a tombstone that keeps them,
// one without disappears, a reply leaves its thread, and a tombstone goes
// once its last reply does. Used to show a delete straight away.
export function applyDelete(quacks: Quack[], id: string): Quack[] {
  return quacks.flatMap((quack): Quack[] => {
    if (quack.id === id) {
      return quack.replies.length > 0 ? [toTombstone(quack)] : []
    }
    const replies = quack.replies.filter((reply) => reply.id !== id)
    if (replies.length === quack.replies.length) return [quack]
    if (quack.deleted && replies.length === 0) return []
    return [{ ...quack, replies }]
  })
}

const toTombstone = ({ id, createdAt, replies }: Quack): Tombstone => ({
  id,
  deleted: true,
  text: null,
  user: null,
  userId: null,
  createdAt,
  replies,
})
