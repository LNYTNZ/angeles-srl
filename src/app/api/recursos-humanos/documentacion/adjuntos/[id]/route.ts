
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/auth/session";
import { obtenerRutaArchivoRRHH } from "@/lib/documentos/storage-recursos-humanos";

export const runtime = "nodejs";

type ContextoRuta = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  request: NextRequest,
  contexto: ContextoRuta,
) {
  try {
    await exigirSesion();

    const { id } = await contexto.params;

    if (!id || id.length > 128) {
      return NextResponse.json(
        { error: "Identificador de archivo inválido." },
        { status: 400 },
      );
    }

    const adjunto = await prisma.documentoEmpleadoAdjunto.findUnique({
      where: { id },
      select: {
        id: true,
        nombreOriginal: true,
        nombreAlmacenado: true,
        tipoMime: true,
        tamanoBytes: true,
      },
    });

    if (!adjunto) {
      return NextResponse.json(
        { error: "El archivo adjunto no existe." },
        { status: 404 },
      );
    }

    // Esperar la resolución de la ruta del archivo.
    const ruta = await obtenerRutaArchivoRRHH(
      adjunto.nombreAlmacenado,
    );

    const contenido = await readFile(ruta);

    const nombreSeguro = adjunto.nombreOriginal
      .replace(/[\r\n"]/g, "_")
      .slice(0, 200);

    const modo =
      request.nextUrl.searchParams.get("download") === "1"
        ? "attachment"
        : "inline";

    return new NextResponse(new Uint8Array(contenido), {
      status: 200,
      headers: {
        "Content-Type": adjunto.tipoMime,
        "Content-Length": String(contenido.length),
        "Content-Disposition": `${modo}; filename="${nombreSeguro}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : "Error interno.";

    if (mensaje.startsWith("No autorizado")) {
      return NextResponse.json(
        { error: mensaje },
        { status: 401 },
      );
    }

    console.error("Error al visualizar adjunto de RRHH:", error);

    return NextResponse.json(
      { error: "No se pudo obtener el archivo adjunto." },
      { status: 500 },
    );
  }
}
