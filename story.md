# User story: Replies to quacks

> "People reply by posting a new quack that starts with '@name …'. Nobody can tell what it answers. I want to reply to a quack and see the replies under it. Replies belong to the people who wrote them: deleting a quack with replies must not take the replies with it. But when a quack is deleted, what it said has to really disappear from the app."

**As a** signed-in user,
**I want to** reply to a quack and read the replies under it,
**so that** a conversation stays together instead of being scattered across the feed as "@name …" quacks.

---

## Acceptance criteria

### Replying

1. Every quack in the feed has a **Reply** action. Replying needs only text (1–280 characters, validated exactly like a quack) and optionally a mood, like a quack. A reply has no poll.
2. `POST /api/quacks/:quackId/replies` with `{ text, mood? }` answers **201** with the reply. The author is taken from the session.
3. Replying to a reply answers **400** "You can only reply to a quack, not to a reply". Replies go one level deep.
4. Replying to a quack that doesn't exist or was deleted answers **404**.
5. Not signed in answers **401**, as everywhere else.

### Reading

6. `GET /api/quacks` returns the top-level quacks, newest first. Each one carries its replies, oldest first. Replies never appear in the feed as quacks of their own, and they don't appear in the **Mine** tab.
7. Under each quack, the replies start **collapsed**. A button shows how many there are ("1 reply", "3 replies"), and clicking it expands the thread: the replies (author, time, mood, text), then a reply form. With no replies, the same button reads "Reply" and opens just the form.
8. The reply count is computed from the reply rows, never stored.
9. Search matches a quack when its text or author **or the text or author of any of its replies** matches. A quack found through one of its replies shows with its thread expanded, so you can see why it matched.

### Deleting (see [ADR 0001](docs/adr/0001-deleted-quacks-leave-a-tombstone.md))

10. Deleting works for the same people as before: the author, or an admin. It is the same endpoint (`DELETE /api/quacks/:quackId`) and the same confirmation dialog. It applies to quacks and replies alike.
11. Deleting leaves a **tombstone**: the row stays with `deletedAt` set, but its text, mood, poll and votes are removed from the database. A second delete answers **404**, as before.
12. A deleted quack that still has replies stays in the feed as a tombstone: it reads "This quack was deleted.", with no author, time, mood, poll or Delete action. Its replies are still there under the same "N replies" button. A tombstone can't be replied to.
13. A deleted quack with no (remaining) replies, and every deleted reply, disappears from the feed, exactly as delete behaves today.
14. The API never sends a deleted quack's content or author: a tombstone is `{ id, deleted: true, text: null, user: null, userId: null, createdAt, replies }`. So the deleted text can't show up anywhere, in the feed, in a thread or in search.

---

## Decisions

Each decision lists what was picked, what we decided against, and why.

| #   | Decision                                                                                                                                         | Decided against                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Deleting leaves a tombstone, for every quack.** Content is wiped, the row stays. (Chosen by the product owner; recorded in ADR 0001.)          | **Hard delete, replies detached** (`parentId → NULL`): replies turn into orphan quacks with no context. **Hybrid** (hard delete without replies, tombstone with): two rules, and which one applies depends on whether someone replied first.                         |
| 2   | **One level of replies.** You reply to a top-level quack only. (Chosen by the product owner.)                                                    | **A tree of any depth**: nested threads, recursive loading and deletes in the middle of a thread are a lot more work than "see the replies under a quack" needs. Reply-to-a-reply is the bonus.                                                                      |
| 3   | **Replies are collapsed** behind an "N replies" button. (Chosen by the product owner.)                                                           | **Always expanded**: shows the conversation at once, but long threads push the top-level quacks apart and the feed stops being scannable.                                                                                                                            |
| 4   | **Search includes replies.** (Chosen by the product owner.)                                                                                      | Searching top-level quacks only: a reply you remember would be unfindable.                                                                                                                                                                                           |
| 5   | **A reply is a `Quack` with a `parentId`** (agent's call).                                                                                       | A separate `Reply` table: it would duplicate text, mood, author, delete and moderation, and the bonus (reply to a reply) would need a second model.                                                                                                                  |
| 6   | **"One level" is enforced in the service, not the database** (agent's call). Lifting it for the bonus is a code change with no migration.        | A database check: Postgres can't check "the parent has no parent" without a trigger, and the rule is meant to be loosened later.                                                                                                                                     |
| 7   | **"Deleted ⇒ no content" is a database CHECK constraint** (agent's call), so a tombstone can never keep its text, whichever code path writes it. | Relying on the service alone: one forgotten `update` would leak deleted text.                                                                                                                                                                                        |
| 8   | **Replies come nested in `GET /api/quacks`** (agent's call). One query, and the client-side search sees replies immediately.                     | `GET /api/quacks/:id/replies` loaded when a thread opens: less data per feed load, but search over replies would need a server-side search endpoint. Worth revisiting at real scale (see ADR 0001, Consequences).                                                    |
| 9   | **Replying has its own endpoint**, `POST /api/quacks/:quackId/replies` (agent's call), with its own DTO that has no `poll`.                      | A `parentId` field on `POST /api/quacks`: one DTO that has to forbid polls only sometimes.                                                                                                                                                                           |
| 10  | **The parent foreign key is `ON DELETE NO ACTION`** (agent's call). Quacks are never hard-deleted by the app any more, so it never fires there.  | `CASCADE` would delete other people's replies; `SET NULL` would orphan them. Deleting a whole user account (not possible from the app) would be refused while other people's replies hang under their quacks: tombstoning an account's quacks is a story of its own. |

## Out of scope

- Replying to a reply (bonus).
- Editing a quack or a reply.
- Notifying the author of a reply.
- Undeleting, or showing admins what a deleted quack said.
- Pagination of the feed or of threads.
- Deleting user accounts.

---

## Proposed schema

```prisma
model Quack {
  id        String     @id @default(cuid())
  // null once the quack is deleted: the row (tombstone) stays, its content doesn't
  text      String?    @db.Text
  mood      QuackMood?
  user      User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId    String
  // set on a reply: the quack it answers. NoAction: the app never hard-deletes
  // a quack, and a reply must never be deleted or orphaned along with its parent.
  parent    Quack?     @relation("QuackReplies", fields: [parentId], references: [id], onDelete: NoAction)
  parentId  String?
  replies   Quack[]    @relation("QuackReplies")
  poll      Poll?
  // set when deleted; see docs/adr/0001-deleted-quacks-leave-a-tombstone.md
  deletedAt DateTime?
  createdAt DateTime   @default(now())
  updatedAt DateTime   @default(now()) @updatedAt

  @@index([userId])
  @@index([parentId])
  @@map("quack")
}
```

Added by hand to the migration (Prisma can't express it):

```sql
ALTER TABLE "quack" ADD CONSTRAINT "quack_deleted_has_no_content" CHECK (
  ("deletedAt" IS NULL AND "text" IS NOT NULL)
  OR ("deletedAt" IS NOT NULL AND "text" IS NULL AND "mood" IS NULL)
);
```

### The four questions

1. **Is everything on screen a simple query?** Yes, all of it is one `findMany`:
   - Feed: `quack WHERE "parentId" IS NULL AND ("deletedAt" IS NULL OR EXISTS a reply WHERE "deletedAt" IS NULL)`, newest first.
   - Replies under a quack: `include: { replies: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } } }` in that same query.
   - Reply count: the length of that list.
   - Mine and search: client-side filters over the feed, as today.
2. **Is anything stored twice, and what keeps it current?** Nothing. The reply count is computed from rows, and author names are joined, not copied.
3. **What happens to related rows when a quack is deleted?** The quack row stays, with `text` and `mood` set to NULL and `deletedAt` set, in one transaction with deleting its `poll`. The poll's options and votes go with it (existing cascades). Replies are untouched and still point at the tombstone.
4. **Does the migration run on production with data?** Yes. It adds two nullable columns and an index, and drops `NOT NULL` on `text`. Every existing row has `"deletedAt" IS NULL` and a non-null `text`, so it already satisfies the new CHECK. No backfill is needed.

---

## Verification

- Backend unit tests: replying (to a quack, to a reply, to a missing or deleted quack); delete tombstones instead of removing; the response DTO never carries a tombstone's content.
- Frontend unit tests: collapsed thread with count, expanding it, the reply form, the tombstone, search matching a reply.
- Playwright: reply to a quack, see it in the expanded thread; delete the quack, and its text is gone while the reply stays under "This quack was deleted.".
- Existing delete tests (unit, backend e2e, Playwright) still pass: a deleted quack without replies still disappears.
