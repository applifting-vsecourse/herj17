# Likes: test cases

> "Each quack gets a like button and a count. Anyone can like a quack once, and take the like back."

Every case is decided; there are no open questions. Storage and counting are in [ADR 0002](docs/adr/0002-likes.md).

## Decisions behind the cases

- **Signed-in users only.** The feed is behind sign-in already, and the like endpoints answer 401 when signed out.
- **Your own quack can be liked.** It is harmless, and refusing it would be a rule nobody asked for.
- **Replies can be liked too.** A reply is a quack (ADR 0001), so it gets the same button and the same endpoints.
- **A deleted quack's likes go with its content.** Like its poll (ADR 0001), they are removed when it becomes a tombstone. A tombstone shows no like button, and liking it answers 404.
- **Like and unlike are idempotent.** `PUT /api/quacks/:quackId/like` and `DELETE /api/quacks/:quackId/like` both answer 200 with `{ likes, likedByMe }`. Liking twice still counts one; unliking something you never liked changes nothing. Neither is an error, so a double click or a retried request can't break anything.
- **You see your own like.** Every quack and reply in the feed carries `likes` (a count computed from rows) and `likedByMe` (for the signed-in viewer). The button is pressed (`aria-pressed`) when `likedByMe`.
- **The count is always shown**, 0 included.
- **The click shows at once** and is rolled back if the server refuses it, like voting in a poll.

## Rules (unit: `QuacksService`, repository mocked)

1. **Like a quack**
   - Given a live quack `q1`
   - When user `u1` likes it
   - Then the repository records a like of `q1` by `u1` (the user comes from the session), and the service returns the repository's `{ likes, likedByMe }`
2. **Unlike a quack**
   - Given a live quack `q1`
   - When user `u1` unlikes it
   - Then the repository removes the like of `q1` by `u1` and the service returns `{ likes, likedByMe }`
3. **Like a missing or deleted quack**
   - Given no live quack `q1` (it never existed, or it is a tombstone)
   - When anyone likes or unlikes it
   - Then the service throws `QuackNotFoundError` and records nothing

## API (integration: supertest against the real backend and Postgres)

4. **Signed out**
   - Given a quack
   - When a signed-out visitor sends `PUT` or `DELETE /api/quacks/:quackId/like`
   - Then the answer is 401 and nothing is recorded
5. **Like**
   - Given a quack by Ann
   - When Bob likes it
   - Then the answer is 200 `{ likes: 1, likedByMe: true }`, and in Bob's feed the quack has `likes: 1, likedByMe: true`
6. **Like twice counts once**
   - Given Bob has liked Ann's quack
   - When Bob likes it again
   - Then the answer is 200 `{ likes: 1, likedByMe: true }`
7. **Two people's likes add up**
   - Given Bob has liked Ann's quack
   - When Ann likes it too (her own quack)
   - Then the answer is `{ likes: 2, likedByMe: true }`, and Bob's feed shows `likes: 2, likedByMe: true`
8. **Others see the count, not my like**
   - Given Bob has liked Ann's quack
   - When Ann reads the feed
   - Then the quack has `likes: 1, likedByMe: false`
9. **Unlike**
   - Given Bob has liked Ann's quack
   - When Bob unlikes it
   - Then the answer is 200 `{ likes: 0, likedByMe: false }`, and the feed agrees
10. **Unlike without a like**
    - Given nobody has liked Ann's quack
    - When Bob unlikes it
    - Then the answer is 200 `{ likes: 0, likedByMe: false }`
11. **A new quack starts at zero**
    - When Ann posts a quack
    - Then it has `likes: 0, likedByMe: false`, in the 201 answer and in the feed
12. **Replies can be liked**
    - Given Bob's reply under Ann's quack
    - When Ann likes the reply
    - Then the answer is `{ likes: 1, likedByMe: true }`, and in the feed the reply has `likes: 1` while its parent still has `likes: 0`
13. **Missing quack**
    - When Bob likes or unlikes a quack id that doesn't exist
    - Then the answer is 404
14. **Deleted quack**
    - Given Bob has liked Ann's quack, which has a reply, and Ann deletes the quack
    - When Bob likes or unlikes it
    - Then the answer is 404, and the tombstone in the feed carries no likes (its like rows are gone from the database)

## End to end (Playwright: browser, frontend, backend, Postgres)

15. **Like and unlike in the feed**
    - Given Ann has posted a quack and Bob is signed in on the feed
    - When Bob clicks its like button
    - Then the button is pressed and shows 1
    - And after a reload it is still pressed and shows 1
    - When Bob clicks it again
    - Then it is no longer pressed and shows 0
