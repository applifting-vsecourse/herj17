import { describe, expect, it } from "vitest"

import { aQuack, aReply, aTombstone } from "@/test/quackFixtures"

import { applyDelete } from "@/features/quack/api/applyDelete"

describe("applyDelete", () => {
  it("drops a quack without replies", () => {
    expect(applyDelete([aQuack({ id: "q1" }), aQuack({ id: "q2" })], "q1")).toEqual([
      aQuack({ id: "q2" }),
    ])
  })

  it("turns a quack with replies into a tombstone that keeps them", () => {
    const reply = aReply()
    const [result] = applyDelete([aQuack({ text: "bye", replies: [reply] })], "q1")

    expect(result).toEqual(aTombstone({ replies: [reply] }))
  })

  it("drops a reply from its thread", () => {
    const kept = aReply({ id: "r2" })
    expect(applyDelete([aQuack({ replies: [aReply(), kept] })], "r1")).toEqual([
      aQuack({ replies: [kept] }),
    ])
  })

  it("drops a tombstone once its last reply is deleted", () => {
    expect(applyDelete([aTombstone({ replies: [aReply()] })], "r1")).toEqual([])
  })
})
