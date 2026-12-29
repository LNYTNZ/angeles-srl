
import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/auth/session";
import {
  guardarArchivoRRHH,
  eliminarArchivoRRHH,
} from "@/lib/documentos/storage-recursos-humanos";

export const runtime = "nodejs";

const MAXIMO_ARCHIVOS = 10;
const MAXIMO_TAMANO = 10 * 1024 * 1024;

function respuestaError(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

function nombreOriginalSeguro(nombre: string) {
  return path.basename(nombre.replace(/\\/g, "/")).slice(0, 255);
}

function manejarError(error: unknown) {
  const mensaje =
    error instanceof Error ? error.message : "Error interno del servidor.";

  if (mensaje.startsWith("No autorizado")) {
    return respuestaError(mensaje, 401);
  }

  const erroresArchivo = [
    "El archivo está vacío.",
    "El archivo supera el límite de 10 MB.",
    "Formato no permitido. Utiliza PDF, JPG, PNG o WEBP.",
    "El contenido del archivo no coincide con su formato.",
  ];

  if (erroresArchivo.includes(mensaje)) {
    return respuestaError(mensaje, 400);
  }

  console.error("Error en adjuntos de documentación RRHH:", error);

  return respuestaError("No se pudo procesar la solicitud.", 500);
}

// GET: consultar archivos adjuntos de un documento.
export async function GET(request: NextRequest) {
  try {
    await exigirSesion();

    const documentoId = request.nextUrl.searchParams.get("documentoId");

    if (!documentoId) {
      return respuestaError("Debes indicar el documento.");
    }

    const documento = await prisma.documentoEmpleado.findUnique({
      where: { id: documentoId },
      select: { id: true },
    });

    if (!documento) {
      return respuestaError("El documento no existe.", 404);
    }

    const adjuntos = await prisma.documentoEmpleadoAdjunto.findMany({
      where: { documentoId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nombreOriginal: true,
        tipoMime: true,
        extension: true,
        tamanoBytes: true,
        createdAt: true,
      },
    });

    return NextResponse.json(adjuntos);
  } catch (error) {
    return manejarError(error);
  }
}

// POST: cargar archivos adjuntos.
export async function POST(request: NextRequest) {
  const archivosGuardados: string[] = [];
  const registrosCreados: string[] = [];

  try {
    await exigirSesion();

    const longitud = Number(request.headers.get("content-length") || 0);

    if (longitud > MAXIMO_ARCHIVOS * MAXIMO_TAMANO + 1024 * 1024) {
      return respuestaError("La carga supera el tamaño permitido.");
    }

    const formulario = await request.formData();
    const documentoId = formulario.get("documentoId");
    const archivos = formulario.getAll("archivos");

    if (typeof documentoId !== "string" || !documentoId.trim()) {
      return respuestaError("Debes indicar el documento.");
    }

    if (archivos.length === 0 || archivos.length > MAXIMO_ARCHIVOS) {
      return respuestaError(
        `Debes seleccionar entre 1 y ${MAXIMO_ARCHIVOS} archivos.`,
      );
    }

    const documento = await prisma.documentoEmpleado.findUnique({
      where: { id: documentoId },
      select: { id: true },
    });

    if (!documento) {
      return respuestaError("El documento no existe.", 404);
    }

    for (const archivo of archivos) {
      if (!(archivo instanceof File)) {
        throw new Error("Archivo inválido.");
      }

      if (archivo.size <= 0) {
        throw new Error("El archivo está vacío.");
      }

      if (archivo.size > MAXIMO_TAMANO) {
        throw new Error("El archivo supera el límite de 10 MB.");
      }

      const guardado = await guardarArchivoRRHH(archivo);

      archivosGuardados.push(guardado.nombreAlmacenado);

      const registro = await prisma.documentoEmpleadoAdjunto.create({
        data: {
          documentoId,
          nombreOriginal: nombreOriginalSeguro(archivo.name),
          nombreAlmacenado: guardado.nombreAlmacenado,
          rutaArchivo: guardado.rutaArchivo,
          tipoMime: guardado.tipoMime,
          extension: guardado.extension,
          tamanoBytes: guardado.tamanoBytes,
        },
        select: { id: true },
      });

      registrosCreados.push(registro.id);
    }

    return NextResponse.json(
      {
        mensaje: "Archivos adjuntados correctamente.",
        cantidad: registrosCreados.length,
      },
      { status: 201 },
    );
  } catch (error) {
    // Revertir registros creados si ocurre un error.
    for (const id of registrosCreados) {
      try {
        await prisma.documentoEmpleadoAdjunto.delete({
          where: { id },
        });
      } catch (errorLimpieza) {
        console.error("Error al limpiar registro:", errorLimpieza);
      }
    }

    // Eliminar archivos físicos guardados durante la operación.
    for (const nombre of archivosGuardados) {
      try {
        await eliminarArchivoRRHH(nombre);
      } catch (errorLimpieza) {
        console.error("Error al limpiar archivo:", errorLimpieza);
      }
    }

    return manejarError(error);
  }
}

// DELETE: eliminar un archivo adjunto.
export async function DELETE(request: NextRequest) {
  try {
    await exigirSesion();

    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return respuestaError("Debes indicar el archivo adjunto.");
    }

    const adjunto = await prisma.documentoEmpleadoAdjunto.findUnique({
      where: { id },
      select: {
        id: true,
        nombreAlmacenado: true,
      },
    });

    if (!adjunto) {
      return respuestaError("El archivo adjunto no existe.", 404);
    }

    await prisma.documentoEmpleadoAdjunto.delete({
      where: { id },
    });

    try {
      await eliminarArchivoRRHH(adjunto.nombreAlmacenado);
    } catch (errorArchivo) {
      console.error("Error al eliminar archivo físico:", errorArchivo);

      return respuestaError(
        "El registro se eliminó, pero no se pudo borrar el archivo físico.",
        500,
      );
    }

    return NextResponse.json({
      mensaje: "Archivo adjunto eliminado correctamente.",
    });
  } catch (error) {
    return manejarError(error);
  }
}
