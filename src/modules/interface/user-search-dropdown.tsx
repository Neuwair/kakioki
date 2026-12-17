import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { SafeImage } from "@/modules/chat/interface/message-bubble-media";
import type { FriendSearchDropdownProps } from "@/types/types-user";

function renderAvatar(avatarUrl?: string, username?: string) {
  if (avatarUrl) {
    return (
      <div className="relative h-full w-full">
        <SafeImage
          src={avatarUrl}
          alt={`${username ?? "User"}'s avatar`}
          fill
          sizes="40px"
          className="object-cover"
        />
      </div>
    );
  }
}

export function FriendSearchDropdown({
  query,
  results,
  isSearching,
  error,
  requestingIds,
  cancelingIds,
  acceptingIds,
  onAdd,
  onCancel,
  onAccept
}: FriendSearchDropdownProps) {
  if (error) {
    return (
      <div role="alert" aria-live="assertive" className="alert-error-globe">
        {error}
      </div>
    );
  }

  if (isSearching) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-center gap-4"
      >
        <span
          aria-hidden="true"
          className="loading-spinner h-4 w-4 animate-spin"
        />
      </div>
    );
  }

  if (results.length === 0) {
    if (query.trim().length === 0) {
      return (
        <div className="global-font flex items-center justify-center">
          Start typing to search for users
        </div>
      );
    }
    return (
      <div className="global-font flex items-center justify-center">
        No users found matching “{query.trim()}”
      </div>
    );
  }

  return (
    <ul aria-label="Friend search results" className="divide-y divide-white/10">
      {results.map((user) => {
        const isRequesting = requestingIds.has(user.id);
        const isCanceling = cancelingIds.has(user.id);
        const isAccepting = acceptingIds.has(user.id);
        const requestingLabel = user.isDefault
          ? "Adding friend"
          : "Sending request";

        return (
          <li
            key={user.id}
            className="rounded-ui flex flex-row flex-wrap items-center justify-between gap-4 p-4 px-4 transition-colors hover:bg-black/20"
          >
            <div className="flex flex-row flex-wrap items-center justify-center gap-4 align-middle">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-white/10">
                {renderAvatar(user.avatarUrl, user.username)}
              </div>
              <div className="flex flex-col flex-wrap justify-center gap-4">
                <h3 className="global-font">{user.username}</h3>
                <p className="global-font text-white/32">ID: {user.userId}</p>
              </div>
            </div>
            <div className="flex flex-row flex-wrap items-center gap-4">
              {user.status === "friends" && (
                <span className="btn flex items-center">Already friends</span>
              )}
              {user.status === "outgoing" && (
                <button
                  type="button"
                  className="btn btn-cancel flex items-center"
                  onClick={() => onCancel(user.id)}
                  onPointerDown={handleBouncePressPointerDown}
                  onKeyDown={handleBouncePressKeyDown}
                  aria-label={`Cancel friend request to ${user.username}`}
                  disabled={isCanceling}
                >
                  <div className="flex items-center justify-center gap-4">
                    {isCanceling && (
                      <span className="loading-spinner h-4 w-4 animate-spin" />
                    )}
                    {isCanceling ? "Cancelling" : "Cancel"}
                  </div>
                </button>
              )}
              {user.status === "incoming" && (
                <button
                  type="button"
                  className="btn flex items-center gap-4"
                  onClick={() => onAccept(user.id)}
                  onPointerDown={handleBouncePressPointerDown}
                  onKeyDown={handleBouncePressKeyDown}
                  aria-label={`Accept friend request from ${user.username}`}
                  disabled={isAccepting}
                >
                  {isAccepting && (
                    <span className="loading-spinner h-4 w-4 animate-spin" />
                  )}
                  Accept
                </button>
              )}
              {user.status === "none" && (
                <button
                  type="button"
                  className="btn flex items-center"
                  onClick={() => onAdd(user.id)}
                  onPointerDown={handleBouncePressPointerDown}
                  onKeyDown={handleBouncePressKeyDown}
                  aria-label={
                    user.isDefault
                      ? `Add ${user.username} as a friend`
                      : `Send friend request to ${user.username}`
                  }
                  disabled={isRequesting}
                >
                  <div className="flex items-center justify-center gap-4">
                    {isRequesting && (
                      <span className="loading-spinner h-4 w-4 animate-spin" />
                    )}
                    {isRequesting ? requestingLabel : "Add"}
                  </div>
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
