# Architecture decision records

One decision per file, mainly the _why_. An ADR is never rewritten: when a decision changes, a new ADR supersedes it and the old one stays as history.

| #                                                | Decision                         | Status   | In one sentence                                                                                                                 |
| ------------------------------------------------ | -------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| [0001](0001-deleted-quacks-leave-a-tombstone.md) | Deleted quacks leave a tombstone | Accepted | Deleting keeps the row with its content wiped (enforced by a CHECK constraint), so replies survive and the deleted words don't. |
| [0002](0002-likes.md)                            | Likes are rows, counted on read  | Accepted | A `Like` row per (quack, user) with that pair as primary key; counts come from `_count`, never a stored counter.                |
