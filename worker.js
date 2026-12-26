import { DurableObject } from "cloudflare:workers";
import { hashes } from "./auth.js";
export class Library extends DurableObject {
  async fetch(req) {
    const db = this.ctx.storage;
    if (req.method === "PUT") {
      const data = await req.arrayBuffer();
      if (data.byteLength > 1900000 || data.byteLength < 29)
        return new Response(null, { status: 413 });
      await db.put("snapshot", data);
      return new Response(null, { status: 204 });
    }
    const data = await db.get("snapshot");
    return new Response(data, {
      status: data ? 200 : 404,
      headers: {
        "Cache-Control": "private,no-store",
        "Content-Type": "application/octet-stream",
      },
    });
  }
}
export default {
  async fetch(req, env) {
    const token = req.headers
      .get("Authorization")
      ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (token && ["GET", "PUT"].includes(req.method)) {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(token),
      );
      if (
        [...new Uint8Array(digest)]
          .map((x) => x.toString(16).padStart(2, "0"))
          .join("") === hashes[req.method]
      )
        return env.LIB.getByName("vaults").fetch(req);
    }
    return new Response(null, { status: 401 });
  },
};
