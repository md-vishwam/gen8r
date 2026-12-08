// Sends a file's bytes, honouring a Range request. Safari will not play a
// video from a server that cannot answer one.

type Options = { type: string; fileName?: string; download?: boolean };

const RANGE = /^bytes=(\d*)-(\d*)$/;

export function bytesResponse(request: Request, bytes: Buffer, options: Options): Response {
  const headers = new Headers({ "Content-Type": options.type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=31536000, immutable" });
  if (options.download) headers.set("Content-Disposition", `attachment; filename="${options.fileName ?? "file"}"`);
  const total = bytes.length;
  const match = RANGE.exec(request.headers.get("range") ?? "");
  if (!match || (!match[1] && !match[2])) {
    headers.set("Content-Length", String(total));
    return new Response(new Uint8Array(bytes), { status: 200, headers });
  }
  const start = match[1] ? Number(match[1]) : Math.max(total - Number(match[2]), 0);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (start >= total || start > end) {
    headers.set("Content-Range", `bytes */${total}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(new Uint8Array(bytes.subarray(start, end + 1)), { status: 206, headers });
}
