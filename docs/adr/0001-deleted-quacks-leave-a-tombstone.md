# 0001 · Deleted quacks leave a tombstone

Status: Accepted · 2026-11-29

## Context

Quacks get replies ([story](../../story.md)). Two requirements meet on delete:

- Replies belong to the people who wrote them, so deleting a quack must not delete its replies.
- When a quack is deleted, what it said must really disappear from the app: from the feed, from threads, from search.

Until now a delete was a real `DELETE` of the row, with the quack's poll and votes cascading after it. That can't hold any more: once replies point at a quack, removing the row either takes the replies with it or leaves them pointing at nothing.

How Quacker deletes is a rule for the whole app, not for replies alone. Authors and moderators (admins) delete through the same endpoint. Every later feature that hangs off a quack (likes, reports, mentions) will have to live with whatever deleted means. It is also hard to undo: once content is hard-deleted it can't come back, and once tombstones exist every query has to know about them.

## Decision

**Deleting a quack, or a reply, leaves a tombstone, always.**

- The row stays, with `deletedAt` set. Its content is removed: `text` and `mood` become NULL, and the poll (with its options and votes) is deleted, all in one transaction. Who wrote it stays in the row (`userId`), but the API never sends it.
- The database guarantees it: a CHECK constraint `quack_deleted_has_no_content` allows a row to be deleted only if it has no text and no mood, and to have no text only if it is deleted. No code path can tombstone a quack and keep its words.
- The API never sends a tombstone's content or author. It sends `{ id, deleted: true, text: null, user: null, userId: null, createdAt, replies }`.
- A tombstone shows in the feed only while it has replies that aren't deleted ("This quack was deleted.", with its replies under it). Without them, it is filtered out, so to users a deleted quack disappears exactly as it did before.
- A tombstone can't be deleted again (404), voted in (its poll is gone, so 404) or replied to (404).
- The parent foreign key is `ON DELETE NO ACTION`: nothing in the app hard-deletes a quack any more, and a reply must never be removed or orphaned by its parent going away.

## Options considered

1. **Tombstone for every quack (chosen).** There is one rule, and replies keep their context ("replying to a deleted quack" is still visible as such). Costs: every query that reads quacks must handle `deletedAt`, and deleted rows stay in the table.
2. **Hard delete, replies detached (`parentId → NULL`).** This is the simplest, and nothing of the deleted quack stays in the database. Rejected: replies silently turn into top-level quacks that answer nothing, and nothing even shows that they were replies.
3. **Hybrid: hard delete when there are no replies, tombstone when there are.** No dead rows for the common case. Rejected: it is two rules, and which one applies depends on whether someone happened to reply first. Every feature after this would have to handle both, and a reply posted while the delete runs is a race between them.

Also rejected: **cascading the delete to the replies**, which breaks "replies belong to their authors", and **soft delete that keeps the text** (a `deletedAt` flag only), where the deleted words would still be in the database and one missed `WHERE` would leak them.

## Consequences

- Every read of quacks filters on `deletedAt`. The CHECK constraint makes a missed filter show an empty tombstone, never deleted text.
- New tables that hang off a quack must decide what a tombstone means for them. The default is: remove the rows that are content (as the poll is) and keep the ones that belong to other people (as replies are).
- Deleted rows stay in the table. At Quacker's size this costs nothing. A cleanup job that hard-deletes tombstones with no replies is possible later without changing this rule for users.
- Deleting a whole user account isn't possible from the app. If it becomes possible, the NO ACTION foreign key will refuse it while other people's replies hang under that user's quacks: tombstoning the account's quacks first is that story's job.
- Admins can't see what a deleted quack said. That is the point. A moderation log would be a separate decision.
- Replies are loaded nested in the feed (one query, and client-side search sees them). At much larger scale, threads would load on demand and search would move to the server. That changes how replies are read, not this rule.
