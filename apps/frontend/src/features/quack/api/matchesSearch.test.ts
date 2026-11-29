import { describe, expect, it } from "vitest"

import { aQuack, aReply, aTombstone } from "@/test/quackFixtures"

import { matchesSearch } from "@/features/quack/api/matchesSearch"

describe("matchesSearch", () => {
  it("matches the quack's own text and author", () => {
    expect(matchesSearch(aQuack({ text: "Bread time" }), "bread")).toEqual({
      isMatch: true,
      isViaReply: false,
    })
    expect(matchesSearch(aQuack(), "caffeinated")).toEqual({ isMatch: true, isViaReply: false })
  })

  it("matches through a reply's text or author", () => {
    const quack = aQuack({ replies: [aReply({ text: "Pond picnic!" })] })

    expect(matchesSearch(quack, "picnic")).toEqual({ isMatch: true, isViaReply: true })
    expect(matchesSearch(quack, "deep duck")).toEqual({ isMatch: true, isViaReply: true })
  })

  it("matches nothing else", () => {
    expect(matchesSearch(aQuack({ replies: [aReply()] }), "swan")).toEqual({
      isMatch: false,
      isViaReply: false,
    })
  })

  it("matches a tombstone only through its replies", () => {
    expect(matchesSearch(aTombstone(), "reply")).toEqual({ isMatch: true, isViaReply: true })
    expect(matchesSearch(aTombstone(), "deleted")).toEqual({ isMatch: false, isViaReply: false })
  })
})
