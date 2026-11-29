import type { LikeSummary } from "@/features/quack/api/quackSchemas"

export type SetLikeInput = {
  quackId: string
  // true likes it, false takes the like back
  isLiked: boolean
}

export function setLike(input: SetLikeInput): Promise<LikeSummary> {
  void input
  return Promise.reject(new Error("not implemented"))
}
