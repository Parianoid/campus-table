import { NextRequest, NextResponse } from "next/server";
import { checkId, partyRequest, RequestError } from "./service";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

async function handle(request: NextRequest) {
  try {
    const id = checkId(request.nextUrl.searchParams.get("id"));
    let fields: Record<string, unknown> | undefined;
    if (request.method === "POST") {
      const source = request.headers.get("origin");
      if (
        request.headers.get("sec-fetch-site") === "cross-site" ||
        (source &&
          (!URL.canParse(source) ||
            new URL(source).host !== (request.headers.get("host") ?? request.nextUrl.host)))
      )
        throw new RequestError("Open your invite on Campus Table.", 403);
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
        throw new RequestError("Send JSON.", 415);
      const body = await request.text();
      if (body.length > 4096) throw new RequestError("Request too large.", 413);
      try {
        fields = JSON.parse(body);
      } catch {
        throw new RequestError("Invalid party request.");
      }
      if (!fields || typeof fields !== "object" || Array.isArray(fields))
        throw new RequestError("Invalid party request.");
    }
    const cookie = "ct-party-" + id;
    const legacy = request.headers.get("authorization") ?? "";
    const current = request.cookies.get(cookie)?.value;
    const { data, session } = await partyRequest(
      id,
      current ?? legacy,
      fields,
      request.headers.get("x-party-background") !== "1",
    );
    const response = NextResponse.json(data, { headers });
    const token = session ?? (!current && legacy && "party" in data ? legacy : undefined);
    if (token !== undefined)
      response.cookies.set(cookie, token, {
        httpOnly: true,
        secure: request.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/api/party",
        maxAge: token ? 60 * 60 * 24 * 30 : 0,
      });
    return response;
  } catch (error) {
    if (error instanceof RequestError)
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    console.error("Party storage unavailable", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { error: "Couldn’t reach shared storage. Try again shortly." },
      { status: 503, headers },
    );
  }
}
export { handle as GET, handle as POST };
