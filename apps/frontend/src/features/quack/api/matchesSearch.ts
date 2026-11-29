import type { Quack, Reply } from "@/features/quack/api/quackSchemas"

const matchesOwn = (item: Reply, needle: string) =>
  item.text.toLowerCase().includes(needle) || item.user.name.toLowerCase().includes(needle)

// Does a feed item match the search? A quack matches on its own text or
// author, or on any of its replies'; `isViaReply` says a reply matched, so the
// thread can be shown open. A tombstone has nothing of its own to match.
// `needle` is expected trimmed and lower-cased.
export function matchesSearch(
  quack: Quack,
  needle: string,
): { isMatch: boolean; isViaReply: boolean } {
  const isViaReply = quack.replies.some((reply) => matchesOwn(reply, needle))
  const isOwnMatch = !quack.deleted && matchesOwn(quack, needle)
  return { isMatch: isOwnMatch || isViaReply, isViaReply }
}
