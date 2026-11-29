import { expect, test } from "@playwright/test"

import { signIn } from "./signIn"

const API = "http://localhost:4050/api"

test("a reply survives its quack being deleted, and the quack's text is gone", async ({
  browser,
}) => {
  const text = `Who's up for bread? ${Date.now()}`
  const replyText = `Me! ${Date.now()}`

  // one page holds one session, so the author and the replier each get their own
  const author = await browser.newPage()
  await signIn(author, "caffeinatedduck@example.com", "password1")
  const created = await author.request.post(`${API}/quacks`, { data: { text } })
  expect(created.ok()).toBe(true)

  const replier = await browser.newPage()
  await signIn(replier, "deepduckthoughts@example.com", "password2")
  await replier.goto("/quacks")
  const quack = replier.getByRole("article").filter({ hasText: text })
  await quack.getByRole("button", { name: "Reply", exact: true }).click()
  await quack.getByLabel("Your reply").fill(replyText)
  await quack.getByRole("button", { name: "Post reply" }).click()
  await expect(quack.getByText(replyText)).toBeVisible()
  await expect(quack.getByRole("button", { name: "1 reply" })).toBeVisible()

  await author.goto("/quacks")
  const own = author.getByRole("article").filter({ hasText: text })
  await own.getByRole("button", { name: "Delete quack" }).first().click()
  const confirm = author.getByRole("alertdialog")
  await confirm.getByRole("button", { name: "Delete" }).click()
  await expect(confirm).toHaveCount(0)

  // the replier reloads: the quack is a tombstone, its text is nowhere
  await replier.reload()
  await expect(replier.getByText(text)).toHaveCount(0)
  await replier.getByLabel("Search quacks").fill(replyText)
  const tombstone = replier.getByRole("article").filter({ hasText: "This quack was deleted." })
  await expect(tombstone).toHaveCount(1)
  // found through its reply, so the thread is open
  await expect(tombstone.getByText(replyText)).toBeVisible()
})
