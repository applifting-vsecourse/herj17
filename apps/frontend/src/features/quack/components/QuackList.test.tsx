// Example component test — the pattern to copy for your own components.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { aReply, aTombstone, aQuack as quack } from "@/test/quackFixtures"

import { QuackList } from "@/features/quack/components/QuackList"

describe("QuackList", () => {
  it("renders quacks with their author", () => {
    render(<QuackList quacks={[quack()]} />)

    expect(screen.getByText("quack quack")).toBeInTheDocument()
    expect(screen.getByText("Caffeinated Duck")).toBeInTheDocument()
    expect(screen.getByText("@CaffeinatedDuck")).toBeInTheDocument()
  })

  it("shows an error with a working reload button", async () => {
    const onReload = vi.fn()
    render(
      <QuackList
        quacks={[]}
        error={new Error("Server unreachable")}
        onReload={onReload}
      />,
    )

    expect(screen.getByText("Couldn't load quacks")).toBeInTheDocument()
    expect(screen.getByText("Server unreachable")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: /reload/i }))
    expect(onReload).toHaveBeenCalledOnce()
  })

  it("offers Delete only on the viewer's own quacks", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QuackList
          viewerId="u1"
          quacks={[
            quack(),
            quack({
              id: "q2",
              text: "not mine",
              userId: "u2",
              user: { id: "u2", name: "Other Duck", username: "OtherDuck" },
            }),
          ]}
        />
      </QueryClientProvider>,
    )

    expect(screen.getAllByRole("button", { name: "Delete quack" })).toHaveLength(1)
  })

  it("offers Delete on every quack to a moderator", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QuackList
          viewerId="admin1"
          isModerator
          quacks={[
            quack(),
            quack({
              id: "q2",
              text: "not mine either",
              userId: "u2",
              user: { id: "u2", name: "Other Duck", username: "OtherDuck" },
            }),
          ]}
        />
      </QueryClientProvider>,
    )

    expect(screen.getAllByRole("button", { name: "Delete quack" })).toHaveLength(2)
  })

  it("shows a custom empty state when nothing is filtered out", () => {
    render(
      <QuackList
        quacks={[]}
        emptyState={<p>You haven&apos;t posted any quacks yet.</p>}
      />,
    )

    expect(screen.getByText("You haven't posted any quacks yet.")).toBeInTheDocument()
  })

  it("prefers the search message over the custom empty state", () => {
    render(
      <QuackList
        quacks={[]}
        isFiltered
        emptyState={<p>You haven&apos;t posted any quacks yet.</p>}
      />,
    )

    expect(screen.getByText("No quacks match your search.")).toBeInTheDocument()
  })

  it("shows a deleted quack as a tombstone, without its author or a Delete action", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QuackList
          isModerator
          quacks={[aTombstone()]}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText("This quack was deleted.")).toBeInTheDocument()
    expect(screen.queryByText("Caffeinated Duck")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Delete quack" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "1 reply" })).toBeInTheDocument()
  })

  it("expands the threads it is told to", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QuackList
          quacks={[
            quack({ replies: [aReply({ text: "found me" })] }),
            quack({ id: "q2", replies: [aReply({ id: "r2", text: "hidden" })] }),
          ]}
          expandedThreadIds={new Set(["q1"])}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText("found me")).toBeInTheDocument()
    expect(screen.queryByText("hidden")).not.toBeInTheDocument()
  })

  it("offers a Like button on quacks and replies, but not on a tombstone", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QuackList
          quacks={[
            quack({ likes: 2, replies: [aReply({ likes: 1 })] }),
            aTombstone({ id: "q2", replies: [aReply({ id: "r2" })] }),
          ]}
          expandedThreadIds={new Set(["q1", "q2"])}
        />
      </QueryClientProvider>,
    )

    // the quack, its reply, and the reply under the tombstone; not the tombstone
    expect(screen.getAllByRole("button", { name: "Like" })).toHaveLength(3)
  })
})
