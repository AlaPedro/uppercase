import { NextResponse } from "next/server";
import { cifraClubPageToSong } from "@/lib/cifraClub";

export const dynamic = "force-dynamic";

const ALLOWED_HOSTS = new Set(["www.cifraclub.com.br", "cifraclub.com.br"]);

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/** Aceita o link com ou sem `https://`. */
function parseCifraClubUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return ALLOWED_HOSTS.has(url.host) ? url : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const url = parseCifraClubUrl(body?.url);
  if (!url) {
    return fail("Use um link de música do cifraclub.com.br.", 400);
  }

  let html: string;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Uppercase/1.0",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return fail(`O Cifra Club não abriu essa página (${res.status}).`, 502);
    }
    html = await res.text();
  } catch {
    return fail("O Cifra Club não respondeu. Tente de novo em instantes.", 502);
  }

  const song = cifraClubPageToSong(html);
  return song
    ? NextResponse.json(song)
    : fail("Não achei uma cifra nessa página. Confira o link da música.", 422);
}
