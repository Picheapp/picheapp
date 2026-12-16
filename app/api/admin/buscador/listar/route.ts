// POST { pueblo, categoria, paginas?, urlPlatea? } -> { listados, fichas }
import { NextResponse } from "next/server";
import { esAdmin } from "@/lib/buscador/admin";
import { listar, urlsListado } from "@/lib/buscador/platea";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await esAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { pueblo = "", categoria = "restaurantes", paginas = 2, urlPlatea } = await req.json();
  try {
    const listados = urlPlatea ? [urlPlatea] : await urlsListado(pueblo, categoria);
    const fichas: string[] = [];
    for (const u of listados) for (const f of await listar(u, Math.min(Number(paginas) || 1, 5))) if (!fichas.includes(f)) fichas.push(f);
    return NextResponse.json({ listados, fichas });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Error" }, { status: 500 });
  }
}
