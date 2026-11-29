import { expect, test } from "@playwright/test"

import { signIn } from "./signIn"

const API = "http://localhost:4050/api"

// cases.md, case 15
test("like a quack, see it stay after a reload, and take it back", async ({ browser }) => {
  const text = `Like me ${Date.now()}`

  // one page holds one session, so the author and the liker each get their own
  const author = await browser.newPage()
  await signIn(author, "caffeinatedduck@example.com", "password1")
  const created = await author.request.post(`${API}/quacks`, { data: { text } })
  expect(created.ok()).toBe(true)

  const liker = await browser.newPage()
  await signIn(liker, "deepduckthoughts@example.com", "password2")
  await liker.goto("/quacks")
  const quack = liker.getByRole("article").filter({ hasText: text })
  const like = quack.getByRole("button", { name: "Like" })

  await expect(like).toHaveAttribute("aria-pressed", "false")
  await expect(like).toHaveAccessibleDescription("0 likes")

  await like.click()
  await expect(like).toHaveAttribute("aria-pressed", "true")
  await expect(like).toHaveAccessibleDescription("1 like")

  await liker.reload()
  await expect(like).toHaveAttribute("aria-pressed", "true")
  await expect(like).toHaveAccessibleDescription("1 like")

  await like.click()
  await expect(like).toHaveAttribute("aria-pressed", "false")
  await expect(like).toHaveAccessibleDescription("0 likes")
})
