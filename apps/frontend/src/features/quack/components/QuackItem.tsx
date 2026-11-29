import type { ReactNode } from "react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { formatDate } from "@/lib/date"
import { MOOD_EMOJI } from "@/lib/moods"

import type { LiveQuack, Reply } from "@/features/quack/api/quackSchemas"
import { DeleteQuackButton } from "@/features/quack/components/DeleteQuackButton"
import { QuackPoll } from "@/features/quack/components/QuackPoll"
import { UsersName } from "@/features/quack/components/UsersName"
import { UsersUserName } from "@/features/quack/components/UsersUserName"

type QuackItemProps = {
  quack: LiveQuack | Reply
  // the author, or an admin; the server enforces it regardless
  canDelete?: boolean
  // a reply in a thread: a smaller avatar, no hairline below
  isReply?: boolean
  // the reply thread, under the text
  children?: ReactNode
}

export function QuackItem({ quack, canDelete, isReply = false, children }: QuackItemProps) {
  const { name, username } = quack.user

  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <article
      className={
        isReply
          ? "flex w-full gap-3"
          : "flex w-full gap-4 border-b border-border pt-2 pb-4 last:border-b-0"
      }
    >
      <Avatar className={isReply ? "size-8" : "size-12"}>
        <AvatarFallback>{initials}</AvatarFallback>
      </Avatar>

      <div className="flex flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span>
            <UsersName name={name} /> <UsersUserName username={username} />
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <time className="text-xs text-muted-foreground">{formatDate(quack.createdAt)}</time>
          {quack.mood ? <span aria-label={quack.mood}>{MOOD_EMOJI[quack.mood]}</span> : null}
          {canDelete ? (
            <div className="ml-auto self-center">
              <DeleteQuackButton quackId={quack.id} />
            </div>
          ) : null}
        </div>
        <p className="text-sm break-words whitespace-pre-line">{quack.text}</p>
        {quack.poll ? (
          <div className="mt-2">
            <QuackPoll
              quackId={quack.id}
              poll={quack.poll}
            />
          </div>
        ) : null}
        {children ? <div className="mt-1">{children}</div> : null}
      </div>
    </article>
  )
}

type TombstoneItemProps = {
  // the reply thread, which is why the tombstone is still in the feed
  children?: ReactNode
}

// A deleted quack that still has replies: no author, time or content
// (docs/adr/0001-deleted-quacks-leave-a-tombstone.md).
export function TombstoneItem({ children }: TombstoneItemProps) {
  return (
    <article className="flex w-full flex-col gap-1 border-b border-border pt-2 pb-4 last:border-b-0">
      <p className="text-sm text-muted-foreground italic">This quack was deleted.</p>
      {children}
    </article>
  )
}
