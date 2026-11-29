import { useMutation, useQueryClient } from "@tanstack/react-query"

import { applyDelete } from "@/features/quack/api/applyDelete"
import { deleteQuack } from "@/features/quack/api/deleteQuack"
import { quackKeys } from "@/features/quack/api/quackKeys"
import type { Quack } from "@/features/quack/api/quackSchemas"

export function useDeleteQuack() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteQuack,
    onSuccess: async (_data, quackId) => {
      // show the delete straight away (gone, or a tombstone), then sync
      queryClient.setQueryData<Quack[]>(quackKeys.lists(), (quacks) =>
        quacks ? applyDelete(quacks, quackId) : quacks,
      )
      await queryClient.invalidateQueries({ queryKey: quackKeys.all() })
    },
  })
}
