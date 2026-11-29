import { api } from "@/lib/api-client"

import { likeSummarySchema, type LikeSummary } from "@/features/quack/api/quackSchemas"

export type SetLikeInput = {
  quackId: string
  // true likes it, false takes the like back
  isLiked: boolean
}

// Both directions are idempotent on the server: liking twice counts once,
// unliking without a like changes nothing.
export async function setLike({ quackId, isLiked }: SetLikeInput): Promise<LikeSummary> {
  const path = `quacks/${quackId}/like`
  const json = await (isLiked ? api.put(path) : api.delete(path)).json()
  return likeSummarySchema.parse(json)
}
