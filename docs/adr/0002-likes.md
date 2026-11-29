# 0002 · Likes are rows, counted on read

Status: Accepted · 2026-11-29

## Context

Every quack (and reply) gets a like button and a count ([cases](../../cases.md)). A person can like a quack once and take the like back. The feed shows each quack's count, and whether the viewer has liked it.

Two things have to hold even when requests race: a double click, two tabs, or a retried request must never count one person twice, and the count must never drift away from who actually liked what. Likes are also the first data that piles up per quack per person, so how they are stored decides how every later reaction (reposts, bookmarks) will be stored. Once production holds likes, changing the storage means migrating them.

## Decision

**A like is a row in a `Like` table with the primary key `(quackId, userId)`. The count is computed from the rows (`_count`) whenever the feed is read. Nothing is stored on the quack.**

- One like per person per quack is the primary key, so Postgres enforces it. Liking is an insert that ignores a conflict (an upsert with nothing to update), and unliking deletes the row if there is one. Both are idempotent, and the endpoints are `PUT` and `DELETE /api/quacks/:quackId/like`.
- `likedByMe` is a filtered relation in the same feed query (`likes: { where: { userId: viewer } }`), the same way polls load "my vote".
- Both foreign keys cascade. Deleting a user takes their likes along. Deleting a quack never removes the row (ADR 0001), so the tombstoning transaction deletes the quack's likes along with its poll.

## Options considered

1. **`Like` rows, counted on read (chosen).** One source of truth, and the database enforces "once per person". The count is a `COUNT(*)` per quack in the feed query, which costs nothing at Quacker's size (hundreds of users, a feed without pagination).
2. **A `likeCount` column on the quack, incremented and decremented.** Cheapest to read. Rejected: it can't tell who liked, so "once per person" and `likedByMe` would need the rows anyway. On its own, a lost or doubled increment drifts the count forever. `CLAUDE.md` also says counts are computed from rows, never stored and incremented.
3. **Both: rows plus a denormalised counter kept in step.** Rows for correctness, a column for cheap reads. Rejected for now: two writes in every like and unlike, which must stay in one transaction or the counter drifts, and all of it for a read cost we don't have. This is the upgrade path if feeds ever get big (see Consequences).

## Consequences

- Correctness lives in the schema: the primary key, not an `if` in the service, is what keeps a double click from counting twice.
- Every feed read counts likes per quack and reply. At much larger scale the feed would be paginated first, and only then would a counter column (option 3) be worth its consistency cost. That would be a new ADR, and the rows stay the source of truth.
- The tombstoning transaction (ADR 0001) now deletes likes too. Anything else added later that hangs off a quack has to be deleted there as well, if it counts as content.
- Liking needs no new screen or settings, only the button and the two endpoints. A list of who liked a quack (the bonus) is a plain query over the same rows.
