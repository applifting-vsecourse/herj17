import type { LiveQuack, Reply, Tombstone } from "@/features/quack/api/quackSchemas"

// Builders for feed data in tests: a live quack, a reply and a tombstone,
// shaped like the API sends them.
export const aQuack = (overrides: Partial<LiveQuack> = {}): LiveQuack => ({
  id: "q1",
  deleted: false,
  text: "quack quack",
  userId: "u1",
  createdAt: new Date("2026-01-01T12:00:00Z"),
  user: { id: "u1", name: "Caffeinated Duck", username: "CaffeinatedDuck" },
  likes: 0,
  likedByMe: false,
  replies: [],
  ...overrides,
})

export const aReply = (overrides: Partial<Reply> = {}): Reply => ({
  id: "r1",
  deleted: false,
  text: "a reply",
  userId: "u2",
  createdAt: new Date("2026-01-01T13:00:00Z"),
  user: { id: "u2", name: "Deep Duck", username: "DeepDuck" },
  likes: 0,
  likedByMe: false,
  ...overrides,
})

export const aTombstone = (overrides: Partial<Tombstone> = {}): Tombstone => ({
  id: "q1",
  deleted: true,
  text: null,
  user: null,
  userId: null,
  createdAt: new Date("2026-01-01T12:00:00Z"),
  replies: [aReply()],
  ...overrides,
})
