
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import {
  guardarArchivoSeguridad,
  eliminarArchivoSeguridad,
} from "@/lib/documentos/storage-seguridad-legal";

export const runtime = "nodejs";

const TIPOS_VALIDOS = [
  "Accidente laboral",
  "Incidente operativo",
  "Fuga de GLP",
  "Incendio",
  "Derrame",
  "Daño material",
  "Falla de equipo",
  "Otro",
];

const GRAVEDADES_VALIDAS = [
  "Leve",
  "Moderada",
  "Grave",
  "Crítica",
];

const ESTADOS_VALIDOS = [
  "Abierto",
  "En investigación",
  "En seguimiento",
  "Cerrado",
];

function texto(valor: FormDataEntryValue | null) {
  return typeof valor === "string" ? valor.trim() : "";
}

function fechaValida(valor: string): Date | null {
  if (!valor) return null;

  const fecha = new Date(`${valor}T12:00:00`);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

async function guardarAdjuntos(
  archivos: File[],
  incidenteId: string,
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
          incidenteId,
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const busqueda = searchParams.get("busqueda")?.trim() || "";
    const activoId = searchParams.get("activoId") || "";
    const tipo = searchParams.get("tipo") || "";
    const gravedad = searchParams.get("gravedad") || "";
    const estado = searchParams.get("estado") || "";

    const incidentes = await prisma.incidente.findMany({
      where: {
        ...(activoId ? { activoId } : {}),
        ...(tipo ? { tipo } : {}),
        ...(gravedad ? { gravedad } : {}),
        ...(estado ? { estado } : {}),
        ...(busqueda
          ? {
              OR: [
                { numero: { contains: busqueda, mode: "insensitive" } },
                { lugar: { contains: busqueda, mode: "insensitive" } },
                { tipo: { contains: busqueda, mode: "insensitive" } },
                { descripcion: { contains: busqueda, mode: "insensitive" } },
                { personaReporta: { contains: busqueda, mode: "insensitive" } },
                { responsable: { contains: busqueda, mode: "insensitive" } },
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

    return NextResponse.json(incidentes);
  } catch (error) {
    console.error("Error al consultar incidentes:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar los incidentes." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  let incidenteId: string | null = null;
  const archivosGuardados: string[] = [];

  try {
    const formData = await request.formData();

    const numero = texto(formData.get("numero"));
    const tipo = texto(formData.get("tipo"));
    const gravedad = texto(formData.get("gravedad"));
    const fechaTexto = texto(formData.get("fecha"));
    const lugar = texto(formData.get("lugar"));
    const personaReporta = texto(formData.get("personaReporta"));
    const descripcion = texto(formData.get("descripcion"));
    const estado = texto(formData.get("estado")) || "Abierto";
    const activoId = texto(formData.get("activoId"));

    const fecha = fechaValida(fechaTexto);

    if (
      !numero ||
      !tipo ||
      !gravedad ||
      !fecha ||
      !lugar ||
      !personaReporta ||
      !descripcion
    ) {
      return NextResponse.json(
        { error: "Completa todos los campos obligatorios." },
        { status: 400 },
      );
    }

    if (!TIPOS_VALIDOS.includes(tipo)) {
      return NextResponse.json(
        { error: "El tipo de incidente no es válido." },
        { status: 400 },
      );
    }

    if (!GRAVEDADES_VALIDAS.includes(gravedad)) {
      return NextResponse.json(
        { error: "La gravedad seleccionada no es válida." },
        { status: 400 },
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 },
      );
    }

    if (activoId) {
      const activo = await prisma.activoOperativo.findUnique({
        where: { id: activoId },
      });

      if (!activo) {
        return NextResponse.json(
          { error: "El activo seleccionado no existe." },
          { status: 400 },
        );
      }
    }

    const duplicado = await prisma.incidente.findUnique({
      where: { numero },
    });

    if (duplicado) {
      return NextResponse.json(
        { error: "Ya existe un incidente con ese número." },
        { status: 409 },
      );
    }

    const fechaSeguimientoTexto = texto(formData.get("fechaSeguimiento"));
    const fechaSeguimiento = fechaSeguimientoTexto
      ? fechaValida(fechaSeguimientoTexto)
      : null;

    if (fechaSeguimientoTexto && !fechaSeguimiento) {
      return NextResponse.json(
        { error: "La fecha de seguimiento no es válida." },
        { status: 400 },
      );
    }

    const incidente = await prisma.incidente.create({
      data: {
        numero,
        tipo,
        gravedad,
        fecha,
        lugar,
        personaReporta,
        descripcion,
        causas: texto(formData.get("causas")) || null,
        consecuencias: texto(formData.get("consecuencias")) || null,
        medidasAdoptadas: texto(formData.get("medidasAdoptadas")) || null,
        accionesCorrectivas: texto(formData.get("accionesCorrectivas")) || null,
        responsable: texto(formData.get("responsable")) || null,
        fechaSeguimiento,
        estado,
        activoId: activoId || null,
      },
    });

    incidenteId = incidente.id;

    const archivos = formData
      .getAll("archivos")
      .filter((item): item is File => item instanceof File && item.size > 0);

    const guardados = await guardarAdjuntos(archivos, incidente.id);
    archivosGuardados.push(...guardados);

    const resultado = await prisma.incidente.findUnique({
      where: { id: incidente.id },
      include: {
        activo: true,
        adjuntos: true,
      },
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    console.error("Error al registrar incidente:", error);

    if (incidenteId) {
      try {
        await prisma.incidente.delete({
          where: { id: incidenteId },
        });
      } catch {
        // Se conserva el error original.
      }
    }

    for (const nombre of archivosGuardados) {
      try {
        await eliminarArchivoSeguridad(nombre);
      } catch {
        // Se conserva el error original.
      }
    }

    return NextResponse.json(
      { error: "No se pudo registrar el incidente." },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const formData = await request.formData();

    const id = texto(formData.get("id"));
    const numero = texto(formData.get("numero"));
    const tipo = texto(formData.get("tipo"));
    const gravedad = texto(formData.get("gravedad"));
    const fechaTexto = texto(formData.get("fecha"));
    const lugar = texto(formData.get("lugar"));
    const personaReporta = texto(formData.get("personaReporta"));
    const descripcion = texto(formData.get("descripcion"));
    const estado = texto(formData.get("estado"));
    const activoId = texto(formData.get("activoId"));

    if (!id) {
      return NextResponse.json(
        { error: "No se identificó el incidente." },
        { status: 400 },
      );
    }

    const existente = await prisma.incidente.findUnique({
      where: { id },
    });

    if (!existente) {
      return NextResponse.json(
        { error: "El incidente no existe." },
        { status: 404 },
      );
    }

    const fecha = fechaValida(fechaTexto);

    if (
      !numero ||
      !tipo ||
      !gravedad ||
      !fecha ||
      !lugar ||
      !personaReporta ||
      !descripcion
    ) {
      return NextResponse.json(
        { error: "Completa todos los campos obligatorios." },
        { status: 400 },
      );
    }

    if (!TIPOS_VALIDOS.includes(tipo)) {
      return NextResponse.json(
        { error: "El tipo de incidente no es válido." },
        { status: 400 },
      );
    }

    if (!GRAVEDADES_VALIDAS.includes(gravedad)) {
      return NextResponse.json(
        { error: "La gravedad seleccionada no es válida." },
        { status: 400 },
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 },
      );
    }

    const duplicado = await prisma.incidente.findFirst({
      where: {
        numero,
        NOT: { id },
      },
    });

    if (duplicado) {
      return NextResponse.json(
        { error: "Ya existe otro incidente con ese número." },
        { status: 409 },
      );
    }

    if (activoId) {
      const activo = await prisma.activoOperativo.findUnique({
        where: { id: activoId },
      });

      if (!activo) {
        return NextResponse.json(
          { error: "El activo seleccionado no existe." },
          { status: 400 },
        );
      }
    }

    const fechaSeguimientoTexto = texto(formData.get("fechaSeguimiento"));
    const fechaSeguimiento = fechaSeguimientoTexto
      ? fechaValida(fechaSeguimientoTexto)
      : null;

    if (fechaSeguimientoTexto && !fechaSeguimiento) {
      return NextResponse.json(
        { error: "La fecha de seguimiento no es válida." },
        { status: 400 },
      );
    }

    await prisma.incidente.update({
      where: { id },
      data: {
        numero,
        tipo,
        gravedad,
        fecha,
        lugar,
        personaReporta,
        descripcion,
        causas: texto(formData.get("causas")) || null,
        consecuencias: texto(formData.get("consecuencias")) || null,
        medidasAdoptadas: texto(formData.get("medidasAdoptadas")) || null,
        accionesCorrectivas: texto(formData.get("accionesCorrectivas")) || null,
        responsable: texto(formData.get("responsable")) || null,
        fechaSeguimiento,
        estado,
        activoId: activoId || null,
      },
    });

    const archivos = formData
      .getAll("archivos")
      .filter((item): item is File => item instanceof File && item.size > 0);

    await guardarAdjuntos(archivos, id);

    const resultado = await prisma.incidente.findUnique({
      where: { id },
      include: {
        activo: true,
        adjuntos: true,
      },
    });

    return NextResponse.json(resultado);
  } catch (error) {
    console.error("Error al actualizar incidente:", error);

    return NextResponse.json(
      { error: "No se pudo actualizar el incidente." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";

    if (!id) {
      return NextResponse.json(
        { error: "No se identificó el incidente." },
        { status: 400 },
      );
    }

    const incidente = await prisma.incidente.findUnique({
      where: { id },
      include: {
        adjuntos: true,
      },
    });

    if (!incidente) {
      return NextResponse.json(
        { error: "El incidente no existe." },
        { status: 404 },
      );
    }

    await prisma.incidente.delete({
      where: { id },
    });

    for (const adjunto of incidente.adjuntos) {
      try {
        await eliminarArchivoSeguridad(adjunto.nombreAlmacenado);
      } catch (error) {
        console.error("No se pudo eliminar un archivo:", error);
      }
    }

    return NextResponse.json({
      mensaje: "Incidente eliminado correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar incidente:", error);

    return NextResponse.json(
      { error: "No se pudo eliminar el incidente." },
      { status: 500 },
    );
  }
}
