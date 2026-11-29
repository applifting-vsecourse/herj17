import { useId, useState, type ReactNode } from "react"
import { MessageCircle } from "lucide-react"

import { Button } from "@/components/ui/button"

import type { Quack } from "@/features/quack/api/quackSchemas"
import { LikeButton } from "@/features/quack/components/LikeButton"
import { QuackItem } from "@/features/quack/components/QuackItem"
import { ReplyForm } from "@/features/quack/components/ReplyForm"

type ReplyThreadProps = {
  quack: Quack
  // the signed-in user; their own replies get a Delete action
  viewerId?: string
  // an admin moderates replies too
  isModerator?: boolean
  // shown open regardless of the toggle, e.g. while a search matches a reply
  isForcedOpen?: boolean
  // shown before the toggle, e.g. the quack's like button
  leading?: ReactNode
}

const toggleLabel = (count: number) =>
  count === 0 ? "Reply" : count === 1 ? "1 reply" : `${count} replies`

// The replies under a quack, collapsed until asked for.
export function ReplyThread({
  leading,
  quack,
  viewerId,
  isModerator = false,
  isForcedOpen,
}: ReplyThreadProps) {
  const [isOpen, setIsOpen] = useState(false)
  const isExpanded = isOpen || Boolean(isForcedOpen)
  const threadId = useId()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        {leading}
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isExpanded}
          aria-controls={threadId}
          onClick={() => setIsOpen(!isExpanded)}
        >
          <MessageCircle className="size-4" />
          {toggleLabel(quack.replies.length)}
        </Button>
      </div>

      {isExpanded ? (
        <div
          id={threadId}
          className="flex flex-col gap-3 border-l border-border pl-4"
        >
          {quack.replies.map((reply) => (
            <QuackItem
              key={reply.id}
              quack={reply}
              isReply
              canDelete={isModerator || (viewerId !== undefined && reply.userId === viewerId)}
            >
              <LikeButton
                quackId={reply.id}
                likes={reply.likes}
                likedByMe={reply.likedByMe}
              />
            </QuackItem>
          ))}
          {/* a tombstone can't be replied to */}
          {quack.deleted ? null : <ReplyForm quackId={quack.id} />}
        </div>
      ) : null}
    </div>
  )
}
