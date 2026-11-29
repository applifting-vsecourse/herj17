import { describe, expect, it } from "vitest"

import { aQuack, aReply, aTombstone } from "@/test/quackFixtures"

import { applyLike } from "@/features/quack/api/applyLike"

describe("applyLike", () => {
  it("sets the likes of a top-level quack", () => {
    const quacks = [aQuack({ id: "q1" }), aQuack({ id: "q2" })]

    expect(applyLike(quacks, "q1", { likes: 3, likedByMe: true })).toEqual([
      aQuack({ id: "q1", likes: 3, likedByMe: true }),
      aQuack({ id: "q2" }),
    ])
  })

  it("sets the likes of a reply, leaving its parent alone", () => {
    const quacks = [aQuack({ replies: [aReply({ id: "r1" }), aReply({ id: "r2" })] })]

    expect(applyLike(quacks, "r2", { likes: 1, likedByMe: true })).toEqual([
      aQuack({ replies: [aReply({ id: "r1" }), aReply({ id: "r2", likes: 1, likedByMe: true })] }),
    ])
  })

  it("reaches replies under a tombstone", () => {
    const quacks = [aTombstone({ replies: [aReply({ id: "r1" })] })]

    expect(applyLike(quacks, "r1", { likes: 2, likedByMe: false })).toEqual([
      aTombstone({ replies: [aReply({ id: "r1", likes: 2 })] }),
    ])
  })
})
