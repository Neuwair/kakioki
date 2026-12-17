export type ProfileUpdateBody = Record<string, unknown>;

export type ProfileUpdateResult = {
  ok: boolean;
  data: { error?: string; success?: boolean } | null;
};

export async function updateProfile(
  body: ProfileUpdateBody
): Promise<ProfileUpdateResult> {
  const response = await fetch("/api/auth/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const data = await response.json().catch(() => null);

  return { ok: response.ok, data };
}
