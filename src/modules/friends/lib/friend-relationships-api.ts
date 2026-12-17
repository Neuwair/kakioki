import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import type {
  FriendListEntry,
  FriendRelationshipAcceptResponse,
  FriendRelationshipsSummary,
  FriendSummaryEntry,
  FriendSummaryResponse
} from "@/types/types-user";

function toFriendListEntry(entry: FriendSummaryEntry): FriendListEntry {
  const user = entry.user;
  return {
    user: {
      id: user.id,
      userId: user.user_id,
      username: user.username,
      avatarUrl: entry.blockedByFriend
        ? undefined
        : (user.avatar_url ?? undefined),
      bio: user.bio ?? undefined,
      publicKey: user.public_key ?? undefined
    },
    request: entry.request,
    threadId: entry.threadPublicId ?? null,
    blockedBySelf: entry.blockedBySelf ?? false,
    blockedByFriend: entry.blockedByFriend ?? false,
    blockCreatedAt: entry.blockedBySelf
      ? (entry.blockedSelfAt ?? null)
      : (entry.blockedFriendAt ?? null)
  };
}

export async function fetchFriendRelationships(
  signal?: AbortSignal
): Promise<FriendRelationshipsSummary> {
  const response = await fetch("/api/friend/summary", {
    method: "GET",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    signal
  });

  const contentType = response.headers.get("content-type") ?? "";
  let parsed: unknown = null;
  if (contentType.includes("application/json")) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
  } else {
    try {
      parsed = await response.text();
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    let serverMessage: string | null = null;
    if (parsed && typeof parsed === "object") {
      const messageContainer = parsed as { error?: unknown; message?: unknown };
      if (typeof messageContainer.error === "string") {
        serverMessage = messageContainer.error;
      } else if (typeof messageContainer.message === "string") {
        serverMessage = messageContainer.message;
      }
    } else if (typeof parsed === "string" && parsed.trim().length > 0) {
      serverMessage = parsed.trim();
    }

    const friendly =
      response.status === 500
        ? (serverMessage ??
          "Friend data unavailable. Please run the database migrations and try again.")
        : (serverMessage ?? `Failed with status ${response.status}`);
    throw new Error(friendly);
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Unexpected response from server");
  }

  const data = parsed as FriendSummaryResponse;
  if (!data.success) {
    throw new Error(data.error || "Unable to load friends");
  }

  return {
    friends: data.friends.map(toFriendListEntry),
    incoming: data.incoming.map(toFriendListEntry),
    outgoing: data.outgoing.map(toFriendListEntry)
  };
}

export async function acceptFriendRelationshipRequest(fromUserId: number) {
  const response = await fetch("/api/friend/request", {
    method: "PATCH",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ fromUserId })
  });

  if (!response.ok) {
    throw new Error(`Failed with status ${response.status}`);
  }

  return (await response.json()) as FriendRelationshipAcceptResponse;
}

export async function cancelOutgoingFriendRequest(toUserId: number) {
  const response = await fetch("/api/friend/request", {
    method: "DELETE",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ toUserId })
  });

  if (!response.ok) {
    throw new Error(`Failed with status ${response.status}`);
  }
}

export async function declineIncomingFriendRequest(fromUserId: number) {
  const response = await fetch("/api/friend/request", {
    method: "DELETE",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ fromUserId })
  });

  if (!response.ok) {
    throw new Error(`Failed with status ${response.status}`);
  }
}
