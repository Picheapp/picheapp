// POST { url, categoria, pueblo?, leerWeb? } -> Negocio (uno a la vez, para no pasarse del tiempo del servidor)
import { NextResponse } from "next/server";
import { esAdmin } from "@/lib/buscador/admin";
import { traerFicha } from "@/lib/buscador/platea";
import { enriquecer } from "@/lib/buscador/sitioWeb";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await esAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { url, categoria = "restaurantes", pueblo = "", leerWeb = true } = await req.json();
  try {
    const neg = await traerFicha(url, categoria, pueblo);
    if (leerWeb) await enriquecer(neg);
    return NextResponse.json(neg);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Error" }, { status: 500 });
  }
}
