import { api } from "@/lib/api-client"

import { replySchema, type QuackMood, type Reply } from "@/features/quack/api/quackSchemas"

export type AddReplyInput = {
  // the quack being replied to
  quackId: string
  text: string
  mood?: QuackMood
}

export async function addReply({ quackId, ...body }: AddReplyInput): Promise<Reply> {
  const json = await api.post(`quacks/${quackId}/replies`, { json: body }).json()
  return replySchema.parse(json)
}
