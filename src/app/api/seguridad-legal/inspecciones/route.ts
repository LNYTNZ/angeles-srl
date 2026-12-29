
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import {
  guardarArchivoSeguridad,
  eliminarArchivoSeguridad,
} from "@/lib/documentos/storage-seguridad-legal";

export const runtime = "nodejs";

const RESULTADOS_VALIDOS = [
  "Pendiente",
  "Con observaciones",
  "Conforme",
  "No conforme",
];

const ESTADOS_VALIDOS = [
  "Pendiente",
  "En seguimiento",
  "Finalizada",
];

function texto(valor: FormDataEntryValue | null): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function fechaValida(valor: string): Date | null {
  if (!valor) return null;

  const fecha = new Date(`${valor}T00:00:00`);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function archivosDeFormulario(formData: FormData): File[] {
  return formData
    .getAll("archivos")
    .filter(
      (archivo): archivo is File =>
        typeof archivo !== "string" && archivo.size > 0
    );
}

async function guardarAdjuntos(
  archivos: File[],
  inspeccionId: string
) {
  const guardados: string[] = [];

  try {
    for (const archivo of archivos) {
      const guardado = await guardarArchivoSeguridad(archivo);

      guardados.push(guardado.nombreAlmacenado);

      await prisma.adjuntoSeguridad.create({
        data: {
          nombreOriginal: archivo.name,
          nombreAlmacenado: guardado.nombreAlmacenado,
          rutaArchivo: guardado.rutaArchivo,
          tipoMime: guardado.tipoMime,
          extension: guardado.extension,
          tamanoBytes: guardado.tamanoBytes,
          inspeccionId,
        },
      });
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

// CONSULTAR INSPECCIONES
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const busqueda = searchParams.get("busqueda")?.trim() || "";
    const activoId = searchParams.get("activoId") || "";
    const estado = searchParams.get("estado") || "";
    const resultado = searchParams.get("resultado") || "";

    const inspecciones = await prisma.inspeccion.findMany({
      where: {
        ...(activoId ? { activoId } : {}),
        ...(estado ? { estado } : {}),
        ...(resultado ? { resultado } : {}),
        ...(busqueda
          ? {
              OR: [
                {
                  numero: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  tipo: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  inspector: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  hallazgos: {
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
      orderBy: {
        fecha: "desc",
      },
    });

    return NextResponse.json(inspecciones);
  } catch (error) {
    console.error("Error al listar inspecciones:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar las inspecciones." },
      { status: 500 }
    );
  }
}

// REGISTRAR INSPECCIÓN
export async function POST(request: NextRequest) {
  const nombresGuardados: string[] = [];

  try {
    const formData = await request.formData();

    const numero = texto(formData.get("numero"));
    const tipo = texto(formData.get("tipo"));
    const fechaTexto = texto(formData.get("fecha"));
    const inspector = texto(formData.get("inspector"));
    const resultado = texto(formData.get("resultado")) || "Pendiente";
    const estado = texto(formData.get("estado")) || "Pendiente";

    const activoId = texto(formData.get("activoId")) || null;
    const observaciones = texto(formData.get("observaciones"));
    const hallazgos = texto(formData.get("hallazgos"));
    const accionesCorrectivas = texto(
      formData.get("accionesCorrectivas")
    );

    const fechaSeguimientoTexto = texto(
      formData.get("fechaSeguimiento")
    );

    const fecha = fechaValida(fechaTexto);
    const fechaSeguimiento = fechaSeguimientoTexto
      ? fechaValida(fechaSeguimientoTexto)
      : null;

    if (!numero || !tipo || !fecha || !inspector) {
      return NextResponse.json(
        {
          error:
            "Número, tipo, fecha e inspector son campos obligatorios.",
        },
        { status: 400 }
      );
    }

    if (!RESULTADOS_VALIDOS.includes(resultado)) {
      return NextResponse.json(
        { error: "El resultado seleccionado no es válido." },
        { status: 400 }
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 }
      );
    }

    if (fechaSeguimientoTexto && !fechaSeguimiento) {
      return NextResponse.json(
        { error: "La fecha de seguimiento no es válida." },
        { status: 400 }
      );
    }

    const existente = await prisma.inspeccion.findUnique({
      where: { numero },
    });

    if (existente) {
      return NextResponse.json(
        { error: "Ya existe una inspección con ese número." },
        { status: 409 }
      );
    }

    if (activoId) {
      const activo = await prisma.activoOperativo.findUnique({
        where: { id: activoId },
      });

      if (!activo) {
        return NextResponse.json(
          { error: "El activo operativo seleccionado no existe." },
          { status: 404 }
        );
      }
    }

    const archivos = archivosDeFormulario(formData);

    const inspeccion = await prisma.inspeccion.create({
      data: {
        numero,
        tipo,
        fecha,
        inspector,
        resultado,
        estado,
        activoId,
        observaciones: observaciones || null,
        hallazgos: hallazgos || null,
        accionesCorrectivas: accionesCorrectivas || null,
        fechaSeguimiento,
      },
    });

    try {
      const guardados = await guardarAdjuntos(
        archivos,
        inspeccion.id
      );

      nombresGuardados.push(...guardados);
    } catch (error) {
      await prisma.inspeccion.delete({
        where: { id: inspeccion.id },
      });

      throw error;
    }

    const respuesta = await prisma.inspeccion.findUnique({
      where: { id: inspeccion.id },
      include: {
        activo: true,
        adjuntos: true,
      },
    });

    return NextResponse.json(respuesta, { status: 201 });
  } catch (error) {
    console.error("Error al registrar inspección:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo registrar la inspección.",
      },
      { status: 500 }
    );
  }
}

// EDITAR INSPECCIÓN
export async function PUT(request: NextRequest) {
  try {
    const formData = await request.formData();

    const id = texto(formData.get("id"));
    const numero = texto(formData.get("numero"));
    const tipo = texto(formData.get("tipo"));
    const fechaTexto = texto(formData.get("fecha"));
    const inspector = texto(formData.get("inspector"));
    const resultado = texto(formData.get("resultado"));
    const estado = texto(formData.get("estado"));

    const activoId = texto(formData.get("activoId")) || null;
    const observaciones = texto(formData.get("observaciones"));
    const hallazgos = texto(formData.get("hallazgos"));
    const accionesCorrectivas = texto(
      formData.get("accionesCorrectivas")
    );

    const fechaSeguimientoTexto = texto(
      formData.get("fechaSeguimiento")
    );

    const fecha = fechaValida(fechaTexto);
    const fechaSeguimiento = fechaSeguimientoTexto
      ? fechaValida(fechaSeguimientoTexto)
      : null;

    if (!id || !numero || !tipo || !fecha || !inspector) {
      return NextResponse.json(
        { error: "Faltan campos obligatorios." },
        { status: 400 }
      );
    }

    if (!RESULTADOS_VALIDOS.includes(resultado)) {
      return NextResponse.json(
        { error: "El resultado seleccionado no es válido." },
        { status: 400 }
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 }
      );
    }

    if (fechaSeguimientoTexto && !fechaSeguimiento) {
      return NextResponse.json(
        { error: "La fecha de seguimiento no es válida." },
        { status: 400 }
      );
    }

    const actual = await prisma.inspeccion.findUnique({
      where: { id },
    });

    if (!actual) {
      return NextResponse.json(
        { error: "La inspección no existe." },
        { status: 404 }
      );
    }

    const duplicado = await prisma.inspeccion.findFirst({
      where: {
        numero,
        NOT: { id },
      },
    });

    if (duplicado) {
      return NextResponse.json(
        { error: "Ya existe otra inspección con ese número." },
        { status: 409 }
      );
    }

    if (activoId) {
      const activo = await prisma.activoOperativo.findUnique({
        where: { id: activoId },
      });

      if (!activo) {
        return NextResponse.json(
          { error: "El activo operativo seleccionado no existe." },
          { status: 404 }
        );
      }
    }

    const archivos = archivosDeFormulario(formData);

    await prisma.inspeccion.update({
      where: { id },
      data: {
        numero,
        tipo,
        fecha,
        inspector,
        resultado,
        estado,
        activoId,
        observaciones: observaciones || null,
        hallazgos: hallazgos || null,
        accionesCorrectivas: accionesCorrectivas || null,
        fechaSeguimiento,
      },
    });

    await guardarAdjuntos(archivos, id);

    const respuesta = await prisma.inspeccion.findUnique({
      where: { id },
      include: {
        activo: true,
        adjuntos: true,
      },
    });

    return NextResponse.json(respuesta);
  } catch (error) {
    console.error("Error al editar inspección:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo actualizar la inspección.",
      },
      { status: 500 }
    );
  }
}

// ELIMINAR INSPECCIÓN
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";

    if (!id) {
      return NextResponse.json(
        { error: "No se recibió el identificador de la inspección." },
        { status: 400 }
      );
    }

    const inspeccion = await prisma.inspeccion.findUnique({
      where: { id },
      include: {
        adjuntos: true,
      },
    });

    if (!inspeccion) {
      return NextResponse.json(
        { error: "La inspección no existe." },
        { status: 404 }
      );
    }

    await prisma.inspeccion.delete({
      where: { id },
    });

    for (const adjunto of inspeccion.adjuntos) {
      try {
        await eliminarArchivoSeguridad(
          adjunto.nombreAlmacenado
        );
      } catch (error) {
        console.error(
          "No se pudo eliminar el archivo:",
          adjunto.nombreAlmacenado,
          error
        );
      }
    }

    return NextResponse.json({
      mensaje: "Inspección eliminada correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar inspección:", error);

    return NextResponse.json(
      { error: "No se pudo eliminar la inspección." },
      { status: 500 }
    );
  }
}
