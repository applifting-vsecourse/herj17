import type { ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { aQuack, aReply, aTombstone } from "@/test/quackFixtures"

import { ReplyThread } from "@/features/quack/components/ReplyThread"

const renderThread = (props: ComponentProps<typeof ReplyThread>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReplyThread {...props} />
    </QueryClientProvider>,
  )

describe("ReplyThread", () => {
  it("starts collapsed, showing how many replies there are", () => {
    renderThread({
      quack: aQuack({ replies: [aReply(), aReply({ id: "r2", text: "second" })] }),
    })

    expect(screen.getByRole("button", { name: "2 replies" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    expect(screen.queryByText("a reply")).not.toBeInTheDocument()
  })

  it("expands to the replies and a reply form", async () => {
    renderThread({ quack: aQuack({ replies: [aReply()] }) })

    await userEvent.click(screen.getByRole("button", { name: "1 reply" }))

    expect(screen.getByRole("button", { name: "1 reply" })).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("a reply")).toBeInTheDocument()
    expect(screen.getByText("Deep Duck")).toBeInTheDocument()
    expect(screen.getByLabelText("Your reply")).toBeInTheDocument()
  })

  it("reads Reply when there are none yet", async () => {
    renderThread({ quack: aQuack() })

    await userEvent.click(screen.getByRole("button", { name: "Reply" }))

    expect(screen.getByLabelText("Your reply")).toBeInTheDocument()
  })

  it("can't be replied to under a tombstone", async () => {
    renderThread({ quack: aTombstone() })

    await userEvent.click(screen.getByRole("button", { name: "1 reply" }))

    expect(screen.getByText("a reply")).toBeInTheDocument()
    expect(screen.queryByLabelText("Your reply")).not.toBeInTheDocument()
  })

  it("opens by itself when told to, e.g. for a search hit in a reply", () => {
    renderThread({ quack: aQuack({ replies: [aReply()] }), isForcedOpen: true })

    expect(screen.getByText("a reply")).toBeInTheDocument()
  })

  it("offers Delete only on the viewer's own replies", async () => {
    renderThread({
      quack: aQuack({ replies: [aReply(), aReply({ id: "r2", userId: "me", text: "mine" })] }),
      viewerId: "me",
    })

    await userEvent.click(screen.getByRole("button", { name: "2 replies" }))

    expect(screen.getAllByRole("button", { name: "Delete quack" })).toHaveLength(1)
  })
})
