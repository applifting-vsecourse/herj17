import { z } from "zod"

import { MOODS } from "@/lib/moods"

// Per the Applifting frontend playbook: validate every server payload with zod
// and infer types from the schema rather than auto-generating them.
export const quackUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string(),
})

export const quackMoodSchema = z.enum(MOODS)
export type QuackMood = z.infer<typeof quackMoodSchema>

export const pollOptionSchema = z.object({
  id: z.string(),
  text: z.string(),
  votes: z.number(),
})

export const pollSchema = z.object({
  id: z.string(),
  options: z.array(pollOptionSchema),
  totalVotes: z.number(),
  myVoteOptionId: z.string().optional(),
})

export type Poll = z.infer<typeof pollSchema>

const liveFields = {
  id: z.string(),
  deleted: z.literal(false),
  text: z.string(),
  mood: quackMoodSchema.optional(),
  userId: z.string(),
  createdAt: z.coerce.date(),
  user: quackUserSchema,
  poll: pollSchema.optional(),
  // computed from like rows on the server (docs/adr/0002-likes.md)
  likes: z.number(),
  likedByMe: z.boolean(),
}

// A reply never has replies of its own (one level deep), and the API only
// sends live ones: a deleted reply leaves the thread.
export const replySchema = z.object(liveFields)

export const liveQuackSchema = z.object({ ...liveFields, replies: z.array(replySchema) })

// A deleted quack that still has replies. The server never sends what it said
// or who said it (docs/adr/0001-deleted-quacks-leave-a-tombstone.md).
export const tombstoneSchema = z.object({
  id: z.string(),
  deleted: z.literal(true),
  text: z.null(),
  user: z.null(),
  userId: z.null(),
  createdAt: z.coerce.date(),
  replies: z.array(replySchema),
})

export const quackSchema = z.discriminatedUnion("deleted", [liveQuackSchema, tombstoneSchema])

export const quacksSchema = z.array(quackSchema)

export const likeSummarySchema = z.object({ likes: z.number(), likedByMe: z.boolean() })

export type LikeSummary = z.infer<typeof likeSummarySchema>
export type Reply = z.infer<typeof replySchema>
export type LiveQuack = z.infer<typeof liveQuackSchema>
export type Tombstone = z.infer<typeof tombstoneSchema>
// an item of the feed
export type Quack = z.infer<typeof quackSchema>
