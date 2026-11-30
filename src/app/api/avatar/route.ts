import { NextResponse, type NextRequest } from "next/server";

function getImageType(bytes: Uint8Array) {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 6 &&
    String.fromCharCode(...bytes.slice(0, 3)) === "GIF"
  ) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(4, 8)) === "ftyp" &&
    String.fromCharCode(...bytes.slice(8, 12)).startsWith("avif")
  ) {
    return "image/avif";
  }

  return null;
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");
  if (!rawUrl || rawUrl.length > 2048) {
    return NextResponse.json({ error: "URL foto profil tidak valid." }, { status: 400 });
  }

  let avatarUrl: URL;
  try {
    avatarUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "URL foto profil tidak valid." }, { status: 400 });
  }

  if (
    avatarUrl.protocol !== "https:" ||
    !/^lh\d\.googleusercontent\.com$/i.test(avatarUrl.hostname) ||
    avatarUrl.port ||
    avatarUrl.username ||
    avatarUrl.password ||
    !avatarUrl.pathname.startsWith("/a/") ||
    avatarUrl.pathname.includes("..")
  ) {
    return NextResponse.json({ error: "Sumber foto profil tidak diizinkan." }, { status: 400 });
  }

  avatarUrl.pathname = `${avatarUrl.pathname.replace(/=s\d+(?:-c)?$/, "")}=s96-c`;
  avatarUrl.search = "";
  avatarUrl.hash = "";

  try {
    const response = await fetch(avatarUrl, {
      cache: "no-store",
      headers: { Accept: "image/*" },
      redirect: "error",
    });

    if (!response.ok || !response.body) {
      console.error("Google profile avatar request failed:", response.status);
      return NextResponse.json({ error: "Foto profil tidak dapat dimuat." }, { status: 502 });
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    const contentType = getImageType(bytes);
    if (!contentType || bytes.byteLength > 1_000_000) {
      console.error("Google profile avatar returned an invalid image response.");
      return NextResponse.json({ error: "Foto profil tidak valid." }, { status: 502 });
    }

    return new NextResponse(bytes, {
      headers: {
        "Cache-Control": "private, max-age=3600",
        "Content-Length": String(bytes.byteLength),
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    console.error("Unable to retrieve Google profile avatar.");
    return NextResponse.json({ error: "Foto profil tidak dapat dimuat." }, { status: 502 });
  }
}
