import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { aQuack } from "@/test/quackFixtures"

import { setLike } from "@/features/quack/api/like"
import { quackKeys } from "@/features/quack/api/quackKeys"
import type { LiveQuack, Quack } from "@/features/quack/api/quackSchemas"
import { LikeButton } from "@/features/quack/components/LikeButton"

vi.mock("@/features/quack/api/like", () => ({ setLike: vi.fn() }))

// Reads the quack from the feed cache, the way QuackItem gets it, so an
// optimistic update shows the same way it does in the app.
function LikeFromFeed() {
  const { data } = useQuery({
    queryKey: quackKeys.lists(),
    queryFn: () => new Promise<Quack[]>(() => undefined),
    staleTime: Infinity,
  })
  const quack = data?.[0] as LiveQuack | undefined
  return quack ? (
    <LikeButton
      quackId={quack.id}
      likes={quack.likes}
      likedByMe={quack.likedByMe}
    />
  ) : null
}

const renderWith = (quack: LiveQuack) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(quackKeys.lists(), [quack])
  render(
    <QueryClientProvider client={queryClient}>
      <LikeFromFeed />
    </QueryClientProvider>,
  )
}

const likeButton = () => screen.getByRole("button", { name: "Like" })

describe("LikeButton", () => {
  beforeEach(() => {
    vi.mocked(setLike).mockReset()
  })

  it("shows the count, and whether I like it", () => {
    renderWith(aQuack({ likes: 3, likedByMe: true }))

    expect(likeButton()).toHaveAttribute("aria-pressed", "true")
    expect(likeButton()).toHaveAccessibleDescription("3 likes")
  })

  it("shows zero likes too", () => {
    renderWith(aQuack({ likes: 0, likedByMe: false }))

    expect(likeButton()).toHaveAttribute("aria-pressed", "false")
    expect(likeButton()).toHaveAccessibleDescription("0 likes")
  })

  it("likes at once, before the server answers", async () => {
    vi.mocked(setLike).mockReturnValue(new Promise(() => undefined))
    renderWith(aQuack({ likes: 0, likedByMe: false }))

    await userEvent.click(likeButton())

    expect(vi.mocked(setLike).mock.calls[0]?.[0]).toEqual({ quackId: "q1", isLiked: true })
    expect(likeButton()).toHaveAttribute("aria-pressed", "true")
    expect(likeButton()).toHaveAccessibleDescription("1 like")
  })

  it("takes my like back", async () => {
    vi.mocked(setLike).mockResolvedValue({ likes: 0, likedByMe: false })
    renderWith(aQuack({ likes: 1, likedByMe: true }))

    await userEvent.click(likeButton())

    expect(vi.mocked(setLike).mock.calls[0]?.[0]).toEqual({ quackId: "q1", isLiked: false })
    await waitFor(() => expect(likeButton()).toHaveAttribute("aria-pressed", "false"))
    expect(likeButton()).toHaveAccessibleDescription("0 likes")
  })

  it("rolls back when the server refuses", async () => {
    vi.mocked(setLike).mockRejectedValue(new Error("This quack no longer exists"))
    renderWith(aQuack({ likes: 2, likedByMe: false }))

    await userEvent.click(likeButton())

    await waitFor(() => expect(likeButton()).toHaveAttribute("aria-pressed", "false"))
    expect(likeButton()).toHaveAccessibleDescription("2 likes")
  })
})
