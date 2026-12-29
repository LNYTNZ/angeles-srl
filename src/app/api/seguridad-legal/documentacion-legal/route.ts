
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import {
  guardarArchivoSeguridad,
  eliminarArchivoSeguridad,
} from "@/lib/documentos/storage-seguridad-legal";

export const runtime = "nodejs";

const ESTADOS_VALIDOS = [
  "Vigente",
  "Por vencer",
  "Vencido",
  "En trámite",
  "Anulado",
];

const TIPOS_VALIDOS = [
  "Licencia de funcionamiento",
  "Registro",
  "Autorización",
  "Certificado",
  "Permiso",
  "Contrato",
  "Póliza de seguro",
  "Otro",
];

function fechaValida(valor: unknown): Date | null {
  if (typeof valor !== "string" || !valor.trim()) return null;

  const fecha = new Date(`${valor}T12:00:00`);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function texto(valor: FormDataEntryValue | null): string | null {
  if (typeof valor !== "string") return null;
  const resultado = valor.trim();
  return resultado || null;
}

async function guardarAdjuntos(
  documentoLegalId: string,
  archivos: File[],
) {
  const guardados: string[] = [];

  try {
    for (const archivo of archivos) {
      if (!archivo.size) continue;

      const guardado = await guardarArchivoSeguridad(archivo);

      try {
        await prisma.adjuntoSeguridad.create({
          data: {
            nombreOriginal: archivo.name,
            nombreAlmacenado: guardado.nombreAlmacenado,
            rutaArchivo: guardado.rutaArchivo,
            tipoMime: guardado.tipoMime,
            extension: guardado.extension,
            tamanoBytes: guardado.tamanoBytes,
            documentoLegalId,
          },
        });

        guardados.push(guardado.nombreAlmacenado);
      } catch (error) {
        await eliminarArchivoSeguridad(guardado.nombreAlmacenado);
        throw error;
      }
    }

    return guardados;
  } catch (error) {
    for (const nombre of guardados) {
      try {
        await eliminarArchivoSeguridad(nombre);
      } catch {
        // Se conserva el error original.
      }
    }

    throw error;
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const busqueda = searchParams.get("busqueda")?.trim() || "";
    const activoId = searchParams.get("activoId") || "";
    const tipo = searchParams.get("tipo") || "";
    const estado = searchParams.get("estado") || "";

    const documentos = await prisma.documentoLegal.findMany({
      where: {
        ...(activoId ? { activoId } : {}),
        ...(tipo ? { tipo } : {}),
        ...(estado ? { estado } : {}),
        ...(busqueda
          ? {
              OR: [
                { titulo: { contains: busqueda, mode: "insensitive" } },
                { numero: { contains: busqueda, mode: "insensitive" } },
                {
                  entidadEmisora: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  responsable: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        activo: true,
        adjuntos: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(documentos);
  } catch (error) {
    console.error("Error al consultar documentos legales:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar los documentos legales." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  let documentoId: string | null = null;

  try {
    const formData = await request.formData();

    const tipo = texto(formData.get("tipo"));
    const titulo = texto(formData.get("titulo"));
    const numero = texto(formData.get("numero"));
    const entidadEmisora = texto(formData.get("entidadEmisora"));
    const responsable = texto(formData.get("responsable"));
    const fechaEmision = fechaValida(formData.get("fechaEmision"));
    const fechaVencimiento = fechaValida(
      formData.get("fechaVencimiento"),
    );
    const estado = texto(formData.get("estado")) || "Vigente";
    const descripcion = texto(formData.get("descripcion"));
    const observaciones = texto(formData.get("observaciones"));
    const activoId = texto(formData.get("activoId"));

    if (!tipo || !TIPOS_VALIDOS.includes(tipo)) {
      return NextResponse.json(
        { error: "Selecciona un tipo de documento válido." },
        { status: 400 },
      );
    }

    if (!titulo) {
      return NextResponse.json(
        { error: "El título del documento es obligatorio." },
        { status: 400 },
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 },
      );
    }

    if (
      formData.get("fechaEmision") &&
      !fechaEmision
    ) {
      return NextResponse.json(
        { error: "La fecha de emisión no es válida." },
        { status: 400 },
      );
    }

    if (
      formData.get("fechaVencimiento") &&
      !fechaVencimiento
    ) {
      return NextResponse.json(
        { error: "La fecha de vencimiento no es válida." },
        { status: 400 },
      );
    }

    if (
      fechaEmision &&
      fechaVencimiento &&
      fechaVencimiento < fechaEmision
    ) {
      return NextResponse.json(
        { error: "La fecha de vencimiento no puede ser anterior a la emisión." },
        { status: 400 },
      );
    }

    if (activoId) {
      const activo = await prisma.activoOperativo.findUnique({
        where: { id: activoId },
      });

      if (!activo) {
        return NextResponse.json(
          { error: "El activo operativo seleccionado no existe." },
          { status: 400 },
        );
      }
    }

    const documento = await prisma.documentoLegal.create({
      data: {
        tipo,
        titulo,
        numero,
        entidadEmisora,
        responsable,
        fechaEmision,
        fechaVencimiento,
        estado,
        descripcion,
        observaciones,
        activoId,
      },
    });

    documentoId = documento.id;

    const archivos = formData
      .getAll("archivos")
      .filter((item): item is File => item instanceof File);

    await guardarAdjuntos(documento.id, archivos);

    const resultado = await prisma.documentoLegal.findUnique({
      where: { id: documento.id },
      include: { activo: true, adjuntos: true },
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    console.error("Error al registrar documento legal:", error);

    if (documentoId) {
      try {
        const documento = await prisma.documentoLegal.findUnique({
          where: { id: documentoId },
          include: { adjuntos: true },
        });

        if (documento) {
          for (const adjunto of documento.adjuntos) {
            try {
              await eliminarArchivoSeguridad(
                adjunto.nombreAlmacenado,
              );
            } catch {
              // Continúa con la limpieza.
            }
          }

          await prisma.documentoLegal.delete({
            where: { id: documentoId },
          });
        }
      } catch (errorLimpieza) {
        console.error("Error durante la limpieza:", errorLimpieza);
      }
    }

    return NextResponse.json(
      { error: "No se pudo registrar el documento legal." },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const formData = await request.formData();

    const id = texto(formData.get("id"));
    const tipo = texto(formData.get("tipo"));
    const titulo = texto(formData.get("titulo"));
    const numero = texto(formData.get("numero"));
    const entidadEmisora = texto(formData.get("entidadEmisora"));
    const responsable = texto(formData.get("responsable"));
    const fechaEmision = fechaValida(formData.get("fechaEmision"));
    const fechaVencimiento = fechaValida(
      formData.get("fechaVencimiento"),
    );
    const estado = texto(formData.get("estado")) || "Vigente";
    const descripcion = texto(formData.get("descripcion"));
    const observaciones = texto(formData.get("observaciones"));
    const activoId = texto(formData.get("activoId"));

    if (!id || !tipo || !TIPOS_VALIDOS.includes(tipo) || !titulo) {
      return NextResponse.json(
        { error: "Faltan datos obligatorios o el tipo no es válido." },
        { status: 400 },
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 },
      );
    }

    if (
      formData.get("fechaEmision") &&
      !fechaEmision
    ) {
      return NextResponse.json(
        { error: "La fecha de emisión no es válida." },
        { status: 400 },
      );
    }

    if (
      formData.get("fechaVencimiento") &&
      !fechaVencimiento
    ) {
      return NextResponse.json(
        { error: "La fecha de vencimiento no es válida." },
        { status: 400 },
      );
    }

    if (
      fechaEmision &&
      fechaVencimiento &&
      fechaVencimiento < fechaEmision
    ) {
      return NextResponse.json(
        { error: "La fecha de vencimiento no puede ser anterior a la emisión." },
        { status: 400 },
      );
    }

    if (activoId) {
      const activo = await prisma.activoOperativo.findUnique({
        where: { id: activoId },
      });

      if (!activo) {
        return NextResponse.json(
          { error: "El activo operativo seleccionado no existe." },
          { status: 400 },
        );
      }
    }

    const existente = await prisma.documentoLegal.findUnique({
      where: { id },
    });

    if (!existente) {
      return NextResponse.json(
        { error: "El documento legal no existe." },
        { status: 404 },
      );
    }

    await prisma.documentoLegal.update({
      where: { id },
      data: {
        tipo,
        titulo,
        numero,
        entidadEmisora,
        responsable,
        fechaEmision,
        fechaVencimiento,
        estado,
        descripcion,
        observaciones,
        activoId,
      },
    });

    const archivos = formData
      .getAll("archivos")
      .filter((item): item is File => item instanceof File);

    await guardarAdjuntos(id, archivos);

    const resultado = await prisma.documentoLegal.findUnique({
      where: { id },
      include: { activo: true, adjuntos: true },
    });

    return NextResponse.json(resultado);
  } catch (error) {
    console.error("Error al actualizar documento legal:", error);

    return NextResponse.json(
      { error: "No se pudo actualizar el documento legal." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const id =
      typeof body.id === "string" ? body.id.trim() : "";

    if (!id) {
      return NextResponse.json(
        { error: "No se proporcionó el documento que se desea eliminar." },
        { status: 400 },
      );
    }

    const documento = await prisma.documentoLegal.findUnique({
      where: { id },
      include: { adjuntos: true },
    });

    if (!documento) {
      return NextResponse.json(
        { error: "El documento legal no existe." },
        { status: 404 },
      );
    }

    await prisma.documentoLegal.delete({
      where: { id },
    });

    for (const adjunto of documento.adjuntos) {
      try {
        await eliminarArchivoSeguridad(adjunto.nombreAlmacenado);
      } catch (error) {
        console.error(
          "No se pudo eliminar el archivo:",
          adjunto.nombreOriginal,
          error,
        );
      }
    }

    return NextResponse.json({
      mensaje: "Documento legal eliminado correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar documento legal:", error);

    return NextResponse.json(
      { error: "No se pudo eliminar el documento legal." },
      { status: 500 },
    );
  }
}
