
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const ESTADOS_VALIDOS = [
  "Presente",
  "Atraso",
  "Ausente",
  "Permiso",
];

function fechaValida(valor: unknown): Date | null {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return null;
  }

  const fecha = new Date(`${valor}T12:00:00.000Z`);

  if (
    Number.isNaN(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== valor
  ) {
    return null;
  }

  return new Date(`${valor}T00:00:00.000Z`);
}

function horaValida(valor: unknown): Date | null | undefined {
  if (valor === null || valor === "") return null;
  if (valor === undefined) return undefined;

  if (typeof valor !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(valor)) {
    return undefined;
  }

  const [horas, minutos] = valor.split(":").map(Number);

  const fecha = new Date();
  fecha.setUTCHours(horas, minutos, 0, 0);

  return fecha;
}

function formatoAsistencia(asistencia: {
  id: string;
  empleadoId: string;
  fecha: Date;
  horaEntrada: Date | null;
  horaSalida: Date | null;
  estado: string;
  observaciones: string | null;
  createdAt: Date;
  updatedAt: Date;
  empleado?: {
    id: string;
    ci: string | null;
    nombres: string;
    apellidos: string;
    cargo: string;
    area: string;
  };
}) {
  return {
    ...asistencia,
    fecha: asistencia.fecha.toISOString().slice(0, 10),
    horaEntrada: asistencia.horaEntrada
      ? asistencia.horaEntrada.toISOString().slice(11, 16)
      : null,
    horaSalida: asistencia.horaSalida
      ? asistencia.horaSalida.toISOString().slice(11, 16)
      : null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const parametros = request.nextUrl.searchParams;

    const fecha = parametros.get("fecha");
    const empleadoId = parametros.get("empleadoId");
    const estado = parametros.get("estado");
    const busqueda = parametros.get("busqueda");

    const where: {
      fecha?: Date;
      empleadoId?: string;
      estado?: string;
      empleado?: {
        OR: Array<{
          nombres?: { contains: string; mode: "insensitive" };
          apellidos?: { contains: string; mode: "insensitive" };
          ci?: { contains: string; mode: "insensitive" };
        }>;
      };
    } = {};

    if (fecha) {
      const fechaConvertida = fechaValida(fecha);

      if (!fechaConvertida) {
        return NextResponse.json(
          { error: "La fecha no es válida." },
          { status: 400 }
        );
      }

      where.fecha = fechaConvertida;
    }

    if (empleadoId) where.empleadoId = empleadoId;

    if (estado && ESTADOS_VALIDOS.includes(estado)) {
      where.estado = estado;
    }

    if (busqueda?.trim()) {
      const termino = busqueda.trim();

      where.empleado = {
        OR: [
          { nombres: { contains: termino, mode: "insensitive" } },
          { apellidos: { contains: termino, mode: "insensitive" } },
          { ci: { contains: termino, mode: "insensitive" } },
        ],
      };
    }

    const asistencias = await prisma.asistencia.findMany({
      where,
      include: {
        empleado: {
          select: {
            id: true,
            ci: true,
            nombres: true,
            apellidos: true,
            cargo: true,
            area: true,
          },
        },
      },
      orderBy: [
        { fecha: "desc" },
        { empleado: { apellidos: "asc" } },
      ],
    });

    return NextResponse.json(asistencias.map(formatoAsistencia));
  } catch (error) {
    console.error("Error al consultar asistencias:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar las asistencias." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const empleadoId =
      typeof body.empleadoId === "string" ? body.empleadoId.trim() : "";

    const fecha = fechaValida(body.fecha);
    const estado =
      typeof body.estado === "string" ? body.estado : "Presente";

    if (!empleadoId || !fecha) {
      return NextResponse.json(
        { error: "Debes seleccionar un empleado y una fecha válida." },
        { status: 400 }
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado de asistencia no es válido." },
        { status: 400 }
      );
    }

    const empleado = await prisma.empleado.findUnique({
      where: { id: empleadoId },
    });

    if (!empleado || empleado.estado !== "Activo") {
      return NextResponse.json(
        { error: "El empleado no existe o no está activo." },
        { status: 404 }
      );
    }

    const horaEntrada = horaValida(body.horaEntrada);
    const horaSalida = horaValida(body.horaSalida);

    if (horaEntrada === undefined || horaSalida === undefined) {
      return NextResponse.json(
        { error: "El formato de hora debe ser HH:MM." },
        { status: 400 }
      );
    }

    const observaciones =
      typeof body.observaciones === "string"
        ? body.observaciones.trim() || null
        : null;

    const asistencia = await prisma.asistencia.create({
      data: {
        empleadoId,
        fecha,
        estado,
        horaEntrada,
        horaSalida,
        observaciones,
      },
      include: {
        empleado: {
          select: {
            id: true,
            ci: true,
            nombres: true,
            apellidos: true,
            cargo: true,
            area: true,
          },
        },
      },
    });

    return NextResponse.json(formatoAsistencia(asistencia), {
      status: 201,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Este empleado ya tiene asistencia registrada en esa fecha." },
        { status: 409 }
      );
    }

    console.error("Error al registrar asistencia:", error);

    return NextResponse.json(
      { error: "No se pudo registrar la asistencia." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    const id = typeof body.id === "string" ? body.id.trim() : "";

    if (!id) {
      return NextResponse.json(
        { error: "Falta el identificador de la asistencia." },
        { status: 400 }
      );
    }

    const existente = await prisma.asistencia.findUnique({
      where: { id },
    });

    if (!existente) {
      return NextResponse.json(
        { error: "No se encontró el registro de asistencia." },
        { status: 404 }
      );
    }

    const data: {
      empleadoId?: string;
      fecha?: Date;
      estado?: string;
      horaEntrada?: Date | null;
      horaSalida?: Date | null;
      observaciones?: string | null;
    } = {};

    if (body.empleadoId !== undefined) {
      if (typeof body.empleadoId !== "string" || !body.empleadoId.trim()) {
        return NextResponse.json(
          { error: "El empleado seleccionado no es válido." },
          { status: 400 }
        );
      }

      const empleado = await prisma.empleado.findUnique({
        where: { id: body.empleadoId.trim() },
      });

      if (!empleado || empleado.estado !== "Activo") {
        return NextResponse.json(
          { error: "El empleado no existe o no está activo." },
          { status: 400 }
        );
      }

      data.empleadoId = body.empleadoId.trim();
    }

    if (body.fecha !== undefined) {
      const fecha = fechaValida(body.fecha);

      if (!fecha) {
        return NextResponse.json(
          { error: "La fecha no es válida." },
          { status: 400 }
        );
      }

      data.fecha = fecha;
    }

    if (body.estado !== undefined) {
      if (
        typeof body.estado !== "string" ||
        !ESTADOS_VALIDOS.includes(body.estado)
      ) {
        return NextResponse.json(
          { error: "El estado de asistencia no es válido." },
          { status: 400 }
        );
      }

      data.estado = body.estado;
    }

    if (body.horaEntrada !== undefined) {
      const hora = horaValida(body.horaEntrada);

      if (hora === undefined) {
        return NextResponse.json(
          { error: "La hora de entrada debe tener formato HH:MM." },
          { status: 400 }
        );
      }

      data.horaEntrada = hora;
    }

    if (body.horaSalida !== undefined) {
      const hora = horaValida(body.horaSalida);

      if (hora === undefined) {
        return NextResponse.json(
          { error: "La hora de salida debe tener formato HH:MM." },
          { status: 400 }
        );
      }

      data.horaSalida = hora;
    }

    if (body.observaciones !== undefined) {
      data.observaciones =
        typeof body.observaciones === "string"
          ? body.observaciones.trim() || null
          : null;
    }

    const asistencia = await prisma.asistencia.update({
      where: { id },
      data,
      include: {
        empleado: {
          select: {
            id: true,
            ci: true,
            nombres: true,
            apellidos: true,
            cargo: true,
            area: true,
          },
        },
      },
    });

    return NextResponse.json(formatoAsistencia(asistencia));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe una asistencia para ese empleado en esa fecha." },
        { status: 409 }
      );
    }

    console.error("Error al actualizar asistencia:", error);

    return NextResponse.json(
      { error: "No se pudo actualizar la asistencia." },
      { status: 500 }
    );
  }
}
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Falta el identificador de la asistencia." },
        { status: 400 }
      );
    }

    const existente = await prisma.asistencia.findUnique({
      where: { id },
    });

    if (!existente) {
      return NextResponse.json(
        { error: "No se encontró el registro de asistencia." },
        { status: 404 }
      );
    }

    await prisma.asistencia.delete({
      where: { id },
    });

    return NextResponse.json({
      mensaje: "Asistencia eliminada correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar asistencia:", error);

    return NextResponse.json(
      { error: "No se pudo eliminar la asistencia." },
      { status: 500 }
    );
  }
}