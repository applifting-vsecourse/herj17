import type { LikeSummary, Quack, Reply } from "@/features/quack/api/quackSchemas"

const setOn = <T extends Reply>(item: T, quackId: string, summary: LikeSummary): T =>
  item.id === quackId ? { ...item, ...summary } : item

// The feed with `quackId`'s likes replaced by `summary`. The quack may be a
// top-level quack or a reply; a tombstone has no likes.
export function applyLike(quacks: Quack[], quackId: string, summary: LikeSummary): Quack[] {
  return quacks.map((quack) => {
    const replies = quack.replies.map((reply) => setOn(reply, quackId, summary))
    return quack.deleted ? { ...quack, replies } : { ...setOn(quack, quackId, summary), replies }
  })
}
