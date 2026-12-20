import { NextRequest, NextResponse } from "next/server";
import { MediaRepository } from "@/lib/server/repositories/repo-media";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { buildContentDisposition } from "@/lib/server/media/content-disposition";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id: rawId } = await context.params;
  const id = parseInt(rawId, 10);
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
  }

  const mediaRepo = new MediaRepository();
  const asset = await mediaRepo.findById(id);
  if (!asset) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!asset.is_public) {
    const authResult = await requireAuth(request);
    if (authResult instanceof Response) {
      return authResult;
    }
    const allowed = await mediaRepo.canAccess(id, authResult.user.id);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const full = await mediaRepo.getDataById(id);
  if (!full) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const headers = new Headers();
  headers.set("Content-Type", full.content_type);
  headers.set("Content-Length", full.byte_size.toString());
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Security-Policy", "sandbox");
  const fileName = asset.file_name ?? "download";
  headers.set(
    "Content-Disposition",
    buildContentDisposition(full.content_type, fileName)
  );
  headers.set(
    "Cache-Control",
    asset.is_public
      ? "public, max-age=31536000, immutable"
      : "private, no-store"
  );

  return new NextResponse(new Uint8Array(full.data), {
    status: 200,
    headers
  });
}
