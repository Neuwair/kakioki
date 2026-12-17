export const APP_PRESENCE_CHANNEL = "app:presence";

export function userChatNotificationChannel(userId: number) {
  return `user:chat:${userId}`;
}

export function chatMessageChannel(threadId: string) {
  return `chat:thread:${threadId}`;
}

export function chatStatusChannel(threadId: string) {
  return `chat:status:${threadId}`;
}

export function chatControlChannel(threadId: string) {
  return `chat:control:${threadId}`;
}

export function friendChannel(userId: number): string {
  return `user:${userId}:friends`;
}

const LIFECYCLE_CHANNEL_PREFIX = "user:lifecycle:";

export function userLifecycleChannel(userId: number): string {
  return `${LIFECYCLE_CHANNEL_PREFIX}${userId}`;
}
