
import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/auth/session";
import {
  guardarArchivo,
  eliminarArchivo,
} from "@/lib/documentos/storage";

export const runtime = "nodejs";

const MAXIMO_ARCHIVOS = 10;
const TAMANO_MAXIMO = 10 * 1024 * 1024;

function respuestaError(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

function nombreOriginalSeguro(nombre: string): string {
  return path.basename(nombre.replace(/\\/g, "/")).slice(0, 255);
}

// CONSULTAR ARCHIVOS ADJUNTOS DE UN DOCUMENTO
export async function GET(request: NextRequest) {
  try {
    await exigirSesion();

    const documentoId = request.nextUrl.searchParams.get("documentoId");

    if (!documentoId?.trim()) {
      return respuestaError("Debes indicar el documento contable.");
    }

    const documento = await prisma.documentoContable.findUnique({
      where: { id: documentoId },
      select: { id: true },
    });

    if (!documento) {
      return respuestaError("El documento contable no existe.", 404);
    }

    const adjuntos = await prisma.documentoAdjunto.findMany({
      where: { documentoId },
      select: {
        id: true,
        nombreOriginal: true,
        tipoMime: true,
        extension: true,
        tamanoBytes: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ adjuntos });
  } catch (error) {
    console.error("Error al consultar archivos contables:", error);

    if (
      error instanceof Error &&
      error.message.startsWith("No autorizado")
    ) {
      return respuestaError("No autorizado. Debes iniciar sesión.", 401);
    }

    return respuestaError("No se pudieron consultar los archivos.", 500);
  }
}

// CARGAR ARCHIVOS ADJUNTOS
export async function POST(request: NextRequest) {
  const archivosGuardados: string[] = [];

  try {
    await exigirSesion();

    const longitud = Number(request.headers.get("content-length") || 0);

    if (longitud > MAXIMO_ARCHIVOS * TAMANO_MAXIMO + 1024 * 1024) {
      return respuestaError("El tamaño total de la carga supera el límite permitido.");
    }

    const formulario = await request.formData();

    const documentoId = formulario.get("documentoId");
    const archivos = formulario.getAll("archivos");

    if (
      typeof documentoId !== "string" ||
      !documentoId.trim()
    ) {
      return respuestaError("Debes seleccionar un documento contable.");
    }

    if (archivos.length === 0) {
      return respuestaError("Debes seleccionar al menos un archivo.");
    }

    if (archivos.length > MAXIMO_ARCHIVOS) {
      return respuestaError(
        `Puedes subir un máximo de ${MAXIMO_ARCHIVOS} archivos por operación.`
      );
    }

    for (const archivo of archivos) {
      if (!(archivo instanceof File)) {
        return respuestaError("La carga contiene un archivo no válido.");
      }

      if (archivo.size <= 0) {
        return respuestaError("No se permiten archivos vacíos.");
      }

      if (archivo.size > TAMANO_MAXIMO) {
        return respuestaError(
          `El archivo ${nombreOriginalSeguro(archivo.name)} supera los 10 MB.`
        );
      }
    }

    const documento = await prisma.documentoContable.findUnique({
      where: { id: documentoId },
      select: { id: true },
    });

    if (!documento) {
      return respuestaError("El documento contable no existe.", 404);
    }

    const adjuntosCreados = [];

    for (const archivo of archivos as File[]) {
      const guardado = await guardarArchivo(archivo);

      archivosGuardados.push(guardado.nombreAlmacenado);

      const adjunto = await prisma.documentoAdjunto.create({
        data: {
          documentoId,
          nombreOriginal: nombreOriginalSeguro(archivo.name),
          nombreAlmacenado: guardado.nombreAlmacenado,
          rutaArchivo: guardado.rutaArchivo,
          tipoMime: guardado.tipoMime,
          extension: guardado.extension,
          tamanoBytes: guardado.tamanoBytes,
        },
      });

      adjuntosCreados.push(adjunto);
    }

    return NextResponse.json(
      {
        mensaje: "Archivos adjuntados correctamente.",
        adjuntos: adjuntosCreados,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al cargar archivos contables:", error);

    await Promise.allSettled(
      archivosGuardados.map((nombre) => eliminarArchivo(nombre))
    );

    if (
      error instanceof Error &&
      error.message.startsWith("No autorizado")
    ) {
      return respuestaError("No autorizado. Debes iniciar sesión.", 401);
    }

    if (error instanceof Error) {
      const mensajesPermitidos = [
        "El archivo está vacío.",
        "El archivo supera el límite de 10 MB.",
        "Formato no permitido. Utiliza PDF, JPG, PNG o WEBP.",
        "El contenido del archivo no coincide con su formato.",
      ];

      if (mensajesPermitidos.includes(error.message)) {
        return respuestaError(error.message);
      }
    }

    return respuestaError("No se pudieron guardar los archivos.", 500);
  }
}
