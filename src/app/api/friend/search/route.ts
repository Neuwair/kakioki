import { NextRequest, NextResponse } from "next/server";
import { FriendRepository, MessageRepository } from "@/lib";
import { requireAuth } from "@/lib/server/auth/server-auth";

const friendRepository = new FriendRepository();
const messageRepository = new MessageRepository();

type FriendSearchPayload = {
  query?: string;
  limit?: number;
};

function mapRelationship(
  currentUserId: number,
  status?: string,
  requesterId?: number | null,
  addresseeId?: number | null
): "none" | "incoming" | "outgoing" | "friends" {
  if (status === "accepted") {
    return "friends";
  }
  if (status === "pending" && requesterId && addresseeId) {
    if (requesterId === currentUserId) {
      return "outgoing";
    }
    if (addresseeId === currentUserId) {
      return "incoming";
    }
  }
  return "none";
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { user } = authResult;

  try {
    const rawBody = await request.text();
    let body: FriendSearchPayload = {};

    if (rawBody.trim().length > 0) {
      try {
        body = JSON.parse(rawBody) as FriendSearchPayload;
      } catch (parseError) {
        console.error("Friend search payload parse error:", parseError);
        return NextResponse.json(
          { error: "Invalid search payload" },
          { status: 400 }
        );
      }
    }

    const query = typeof body.query === "string" ? body.query : "";
    const limit =
      typeof body.limit === "number"
        ? Math.min(Math.max(body.limit, 1), 50)
        : 20;

    if (!query.trim()) {
      return NextResponse.json({ results: [] });
    }

    const matches = await friendRepository.searchUsersFuzzy(
      query,
      user.id,
      limit
    );

    const blockStatuses = await messageRepository.getBlockStatusesForUsers(
      user.id,
      matches.map((match) => match.id)
    );

    const results = matches.map((match) => {
      const blockStatus = blockStatuses.get(match.id);
      return {
        id: match.id,
        userId: match.user_id,
        username: match.username,
        avatarUrl: blockStatus?.blockedByFriend ? null : match.avatar_url,
        isDefault: match.is_default ?? false,
        status: mapRelationship(
          user.id,
          match.friendship_status,
          match.requester_id,
          match.addressee_id
        ),
        requestId: match.friendship_id ?? null,
        requesterId: match.requester_id ?? null,
        addresseeId: match.addressee_id ?? null
      };
    });

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Friend search error:", error);
    return NextResponse.json(
      { error: "Failed to search for friends" },
      { status: 500 }
    );
  }
}
