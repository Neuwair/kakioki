import { MessageRepository } from "@/lib";
import { requireAuth } from "@/lib/server/auth/server-auth";
import {
  MissingAblyKeyError,
  buildAblyCapability,
  getAblyRest
} from "@/lib/server/realtime/ably-server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { user } = authResult;

  try {
    const rest = getAblyRest();
    const uid = user.id;
    const threadIds = await new MessageRepository().getThreadPublicIdsForUser(
      uid
    );
    const capability = buildAblyCapability(uid, threadIds);
    const tokenRequest = await rest.auth.createTokenRequest({
      clientId: uid.toString(),
      capability
    });

    return NextResponse.json(tokenRequest);
  } catch (error) {
    console.error("Ably token error:", error);
    if (error instanceof MissingAblyKeyError) {
      return NextResponse.json(
        { error: "Ably API key missing" },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create token" },
      { status: 500 }
    );
  }
}
