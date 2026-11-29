import type { ReactNode } from "react"
import { Loader2, RefreshCw } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import type { Quack } from "@/features/quack/api/quackSchemas"
import { LikeButton } from "@/features/quack/components/LikeButton"
import { QuackItem, TombstoneItem } from "@/features/quack/components/QuackItem"
import { ReplyThread } from "@/features/quack/components/ReplyThread"

type QuackListProps = {
  quacks: Quack[]
  isLoading?: boolean
  error?: Error
  isFiltered?: boolean
  onReload?: () => void
  // the signed-in user; their own quacks get a Delete action
  viewerId?: string
  // an admin moderates the feed: every quack gets a Delete action
  isModerator?: boolean
  // replaces the default empty message when nothing is filtered out
  emptyState?: ReactNode
  // quacks whose reply thread is shown open, e.g. because a reply matched the search
  expandedThreadIds?: ReadonlySet<string>
}

export function QuackList({
  quacks,
  isLoading,
  error,
  isFiltered,
  onReload,
  viewerId,
  isModerator = false,
  emptyState,
  expandedThreadIds,
}: QuackListProps) {
  return (
    <div className="flex flex-col">
      {isLoading && quacks.length === 0 ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : null}

      {error ? (
        <Alert
          variant="destructive"
          className="mb-4"
        >
          <AlertTitle>Couldn&apos;t load quacks</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{error.message}</span>
            {onReload ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onReload}
              >
                <RefreshCw className="size-4" />
                Reload
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {!isLoading && !error && quacks.length === 0 ? (
        isFiltered ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No quacks match your search.
          </p>
        ) : (
          (emptyState ?? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No quacks yet. Post the first one.
            </p>
          ))
        )
      ) : null}

      {quacks.map((quack) => {
        const thread = (
          <ReplyThread
            quack={quack}
            viewerId={viewerId}
            isModerator={isModerator}
            isForcedOpen={expandedThreadIds?.has(quack.id)}
            // a tombstone can't be liked: its likes went with its content
            leading={
              quack.deleted ? undefined : (
                <LikeButton
                  quackId={quack.id}
                  likes={quack.likes}
                  likedByMe={quack.likedByMe}
                />
              )
            }
          />
        )
        return quack.deleted ? (
          <TombstoneItem key={quack.id}>{thread}</TombstoneItem>
        ) : (
          <QuackItem
            key={quack.id}
            quack={quack}
            canDelete={isModerator || (viewerId !== undefined && quack.userId === viewerId)}
          >
            {thread}
          </QuackItem>
        )
      })}
    </div>
  )
}
