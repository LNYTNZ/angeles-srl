
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/auth/session";
import {
  obtenerRutaArchivo,
  eliminarArchivo,
} from "@/lib/documentos/storage";

export const runtime = "nodejs";

type ContextoRuta = {
  params: Promise<{
    adjuntoId: string;
  }>;
};

function respuestaError(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

export async function GET(
  _request: NextRequest,
  contexto: ContextoRuta
) {
  try {
    await exigirSesion();

    const { adjuntoId } = await contexto.params;

    const adjunto = await prisma.documentoAdjunto.findUnique({
      where: { id: adjuntoId },
    });

    if (!adjunto) {
      return respuestaError("El archivo adjunto no existe.", 404);
    }

    const ruta = await obtenerRutaArchivo(
      adjunto.nombreAlmacenado
    );

    const contenido = await readFile(ruta);

    return new NextResponse(new Uint8Array(contenido), {
      status: 200,
      headers: {
        "Content-Type": adjunto.tipoMime,
        "Content-Length": String(contenido.length),
        "Content-Disposition": `attachment; filename="documento${adjunto.extension}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error("Error al descargar archivo contable:", error);

    if (
      error instanceof Error &&
      error.message.startsWith("No autorizado")
    ) {
      return respuestaError("No autorizado. Debes iniciar sesión.", 401);
    }

    return respuestaError(
      "No se pudo descargar el archivo solicitado.",
      500
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  contexto: ContextoRuta
) {
  try {
    await exigirSesion();

    const { adjuntoId } = await contexto.params;

    const adjunto = await prisma.documentoAdjunto.findUnique({
      where: { id: adjuntoId },
    });

    if (!adjunto) {
      return respuestaError("El archivo adjunto no existe.", 404);
    }

    await eliminarArchivo(adjunto.nombreAlmacenado);

    await prisma.documentoAdjunto.delete({
      where: { id: adjuntoId },
    });

    return NextResponse.json({
      mensaje: "Archivo eliminado correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar archivo contable:", error);

    if (
      error instanceof Error &&
      error.message.startsWith("No autorizado")
    ) {
      return respuestaError("No autorizado. Debes iniciar sesión.", 401);
    }

    return respuestaError(
      "No se pudo eliminar el archivo solicitado.",
      500
    );
  }
}
