import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import type {
  FriendRelationshipStatus,
  FriendSearchItem,
  FriendSearchResponse
} from "@/types/types-user";

interface FriendRequestMutationResponse {
  status?: FriendRelationshipStatus;
  request?: {
    id?: number;
    from_id?: number;
    to_id?: number;
  };
}

export async function searchFriendResults(
  query: string,
  signal: AbortSignal
): Promise<FriendSearchItem[]> {
  const response = await fetch("/api/friend/search", {
    method: "POST",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query }),
    signal
  });

  if (!response.ok) {
    throw new Error(`Search failed with status ${response.status}`);
  }

  const data = (await response.json()) as FriendSearchResponse;
  return data.results.map((item) => ({
    id: item.id,
    userId: item.userId,
    username: item.username,
    avatarUrl: item.avatarUrl,
    isDefault: item.isDefault ?? false,
    status: item.status,
    requestId: item.requestId,
    requesterId: item.requesterId,
    addresseeId: item.addresseeId
  }));
}

export async function sendFriendRequest(targetUserId: number) {
  const response = await fetch("/api/friend/request", {
    method: "POST",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ toUserId: targetUserId })
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return (await response.json()) as FriendRequestMutationResponse;
}

export async function cancelFriendRequest(targetUserId: number) {
  const response = await fetch("/api/friend/request", {
    method: "DELETE",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ toUserId: targetUserId })
  });

  if (!response.ok) {
    throw new Error(`Cancel failed with status ${response.status}`);
  }
}

export async function acceptFriendRequest(sourceUserId: number) {
  const response = await fetch("/api/friend/request", {
    method: "PATCH",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ fromUserId: sourceUserId })
  });

  if (!response.ok) {
    throw new Error(`Accept failed with status ${response.status}`);
  }

  return (await response.json()) as FriendRequestMutationResponse;
}
