import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { aReply } from "@/test/quackFixtures"

import { addReply } from "@/features/quack/api/addReply"
import { ReplyForm } from "@/features/quack/components/ReplyForm"

vi.mock("@/features/quack/api/addReply", () => ({ addReply: vi.fn() }))

const renderForm = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReplyForm quackId="q1" />
    </QueryClientProvider>,
  )

describe("ReplyForm", () => {
  beforeEach(() => {
    vi.mocked(addReply).mockReset()
  })

  it("posts the reply to its quack and clears the field", async () => {
    vi.mocked(addReply).mockResolvedValue(aReply({ text: "Me too" }))
    renderForm()

    await userEvent.type(screen.getByLabelText("Your reply"), "Me too")
    await userEvent.click(screen.getByRole("button", { name: "Post reply" }))

    // TanStack Query passes its own context as a second argument
    expect(vi.mocked(addReply).mock.calls[0]?.[0]).toEqual({ quackId: "q1", text: "Me too" })
    await waitFor(() => expect(screen.getByLabelText("Your reply")).toHaveValue(""))
  })

  it("asks for text before posting", async () => {
    renderForm()

    await userEvent.click(screen.getByRole("button", { name: "Post reply" }))

    expect(await screen.findByText("Write something first")).toBeInTheDocument()
    expect(addReply).not.toHaveBeenCalled()
  })
})
