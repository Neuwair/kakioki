import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/server/auth/server-auth";
import { MessageRepository, FriendRepository } from "@/lib";
import { getChatThreadForUser } from "@/lib/server/chat/helpers/helper-route-chat";

const messageRepository = new MessageRepository();
const friendRepository = new FriendRepository();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ "thread-id": string }> }
) {
  const user = await requireAuthenticatedUser(request);
  if (user instanceof Response) {
    return user;
  }

  const { "thread-id": threadId } = await context.params;
  if (!threadId) {
    return NextResponse.json(
      { success: false, error: "Thread id missing" },
      { status: 400 }
    );
  }

  const thread = await getChatThreadForUser(
    threadId,
    user.id,
    messageRepository
  );
  if (thread instanceof Response) {
    return thread;
  }

  const otherUserId =
    thread.userAId === user.id ? thread.userBId : thread.userAId;
  const searchParams = request.nextUrl.searchParams;
  const limitParam = searchParams.get("limit");
  const afterParam = searchParams.get("after");
  const limit = limitParam ? Number(limitParam) : undefined;
  const after = afterParam && afterParam.trim().length > 0 ? afterParam : null;

  const [messages, blockStatus, isFriend] = await Promise.all([
    messageRepository.fetchThreadMessages({
      threadPublicId: thread.threadId,
      limit,
      after
    }),
    messageRepository.getBlockStatus(user.id, otherUserId),
    friendRepository.hasAcceptedFriendship(user.id, otherUserId)
  ]);

  return NextResponse.json({
    success: true,
    thread: {
      threadId: thread.threadId,
      participants: [thread.userAId, thread.userBId],
      isFriend,
      block: {
        isBlocked: blockStatus.blockedBySelf || blockStatus.blockedByFriend,
        blockedBySelf: blockStatus.blockedBySelf,
        blockedByOther: blockStatus.blockedByFriend,
        createdAt:
          blockStatus.blockedSelfAt ?? blockStatus.blockedFriendAt ?? null
      }
    },
    messages
  });
}
