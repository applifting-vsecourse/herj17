import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { applyLike } from "@/features/quack/api/applyLike"
import { setLike } from "@/features/quack/api/like"
import { quackKeys } from "@/features/quack/api/quackKeys"
import type { LikeSummary, Quack } from "@/features/quack/api/quackSchemas"

type LikeVariables = {
  isLiked: boolean
  // what the button showed before the click, to roll back to
  previous: LikeSummary
}

// Optimistic: the like shows in the feed at once and is rolled back if the
// server refuses it.
export function useLike(quackId: string) {
  const queryClient = useQueryClient()
  const setSummary = (summary: LikeSummary) =>
    queryClient.setQueryData<Quack[]>(quackKeys.lists(), (quacks) =>
      quacks ? applyLike(quacks, quackId, summary) : quacks,
    )

  return useMutation({
    mutationKey: [...quackKeys.all(), "like", quackId],
    // clicks on one quack reach the server in order, so the last one wins
    scope: { id: `like-${quackId}` },
    mutationFn: ({ isLiked }: LikeVariables) => setLike({ quackId, isLiked }),
    onMutate: async ({ isLiked, previous }) => {
      // an in-flight refetch would land after this and wipe out the click
      await queryClient.cancelQueries({ queryKey: quackKeys.lists() })
      const delta = isLiked === previous.likedByMe ? 0 : isLiked ? 1 : -1
      setSummary({ likes: previous.likes + delta, likedByMe: isLiked })
    },
    onError: (error, { previous }) => {
      setSummary(previous)
      toast.error(error.message)
    },
    // the server's count includes everyone else's likes too
    onSuccess: (summary) => setSummary(summary),
  })
}
