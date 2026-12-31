import { createClient } from "@supabase/supabase-js";
import { pilot } from "../pilot";
import {
  expiryCutoff,
  empty,
  type LibraryBackup,
  type Snapshot,
} from "../../snapshot";

async function library(request: Request) {
  const identity = await pilot(request);
  if (identity instanceof Response) return identity;
  const user = identity;
  if (new URL(request.url).searchParams.get("owner") !== user.id)
    return new Response(null, { status: 403 });
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return new Response(null, { status: 503 });
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  async function access(
    expected: number | null,
    replacement: LibraryBackup | null,
  ) {
    const { data, error } = await admin.rpc("study_library", {
      student: user.id,
      expected,
      replacement,
    });
    if (error) throw new Error("Library storage unavailable");
    return data as { revision: number; library: LibraryBackup | null } | null;
  }
  const current = await access(null, null);
  if (!current) return new Response(null, { status: 503 });
  const old = current.library ?? empty;
  const update = request.method === "PUT" ? await request.json() : null;
  if (update && update.revision !== current.revision)
    return new Response(null, { status: 409 });
  const next: LibraryBackup = update?.library ?? old;
  if (
    !Array.isArray(next.preferences) ||
    !Array.isArray(next.guides) ||
    !("folders" in next
      ? Array.isArray(next.folders) && Array.isArray(next.deletedFolders)
      : Array.isArray(next.courses)) ||
    !Array.isArray(next.deleted) ||
    !Array.isArray(next.settings)
  )
    return new Response(null, { status: 400 });
  if (update && current.library && "folders" in old && !("folders" in next))
    return new Response(null, { status: 409 });
  const deleted = new Set([...old.deleted, ...next.deleted]);
  const ids = new Set(next.guides.map((g) => g.id));
  const expired = (g: Snapshot["guides"][number]) =>
    g.trashed != null && g.trashed <= expiryCutoff();
  for (const g of old.guides)
    if (!ids.has(g.id) || expired(g)) deleted.add(g.id);
  for (const g of next.guides) if (expired(g)) deleted.add(g.id);
  const guides = next.guides.filter((g) => !deleted.has(g.id));
  let cleaned: LibraryBackup = { ...next, deleted: [...deleted], guides };
  if ("folders" in next) {
    const folderDeletes = new Set([
      ...("folders" in old ? old.deletedFolders : []),
      ...next.deletedFolders,
    ]);
    const folders = next.folders.filter(
      (folder) => !folderDeletes.has(folder.id),
    );
    const available = new Set(folders.map(({ id }) => id));
    cleaned = {
      ...next,
      folders,
      deleted: [...deleted],
      deletedFolders: [...folderDeletes],
      guides: guides.map((guide) =>
        guide.folderId && !available.has(guide.folderId)
          ? { ...guide, folderId: undefined }
          : guide,
      ),
    };
  }
  if (
    !update &&
    deleted.size === old.deleted.length &&
    request.headers.get("If-None-Match") === String(current.revision)
  )
    return new Response(null, { status: 304 });
  const result =
    update || deleted.size !== old.deleted.length
      ? await access(current.revision, cleaned)
      : { revision: current.revision, library: old };
  return result
    ? Response.json(result, { headers: { "Cache-Control": "no-store" } })
    : new Response(null, { status: 409 });
}
async function handle(request: Request) {
  try {
    return await library(request);
  } catch {
    return new Response(null, { status: 503 });
  }
}
export { handle as GET, handle as PUT };
