import type { LikeSummary, Quack } from "@/features/quack/api/quackSchemas"

// The feed with `quackId`'s likes replaced by `summary`. The quack may be a
// top-level quack or a reply; a tombstone has no likes.
export function applyLike(quacks: Quack[], quackId: string, summary: LikeSummary): Quack[] {
  void quacks
  void quackId
  void summary
  throw new Error("not implemented")
}
