import { useContext, useId } from "react"
import { QueryClientContext } from "@tanstack/react-query"
import { Heart } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { LikeSummary } from "@/features/quack/api/quackSchemas"
import { useLike } from "@/features/quack/hooks/useLike"

type LikeButtonProps = LikeSummary & { quackId: string }

const describe = (likes: number) => `${likes} ${likes === 1 ? "like" : "likes"}`

// A toggle, pressed when I like it. The count is its description, so a screen
// reader hears "Like, toggle button, pressed, 3 likes".
export function LikeButton(props: LikeButtonProps) {
  // A feed rendered without a query client (a static preview, a component
  // test) can't send a like, so it only shows the count.
  const queryClient = useContext(QueryClientContext)
  return queryClient ? <LikeToggle {...props} /> : <LikeCount likes={props.likes} />
}

function LikeToggle(props: LikeButtonProps) {
  const { quackId, likes } = props
  const isLikedByMe = props.likedByMe
  const like = useLike(quackId)
  const descriptionId = useId()

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label="Like"
      aria-pressed={isLikedByMe}
      aria-describedby={descriptionId}
      onClick={() =>
        like.mutate({ isLiked: !isLikedByMe, previous: { likes, likedByMe: isLikedByMe } })
      }
    >
      <Heart className={cn("size-4", isLikedByMe && "fill-current")} />
      <span aria-hidden="true">{likes}</span>
      <span
        id={descriptionId}
        className="sr-only"
      >
        {describe(likes)}
      </span>
    </Button>
  )
}

function LikeCount({ likes }: { likes: number }) {
  return (
    <span className="inline-flex items-center gap-1 px-3 text-sm text-muted-foreground">
      <Heart
        className="size-4"
        aria-hidden="true"
      />
      <span aria-hidden="true">{likes}</span>
      <span className="sr-only">{describe(likes)}</span>
    </span>
  )
}
