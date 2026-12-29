
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const estadosPermitidos = [
  "Programado",
  "EnCurso",
  "Finalizado",
  "Cancelado",
];

function fechaValida(valor: unknown): Date | null {
  if (typeof valor !== "string" || !valor.trim()) return null;

  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const busqueda = searchParams.get("busqueda")?.trim() || "";
    const estado = searchParams.get("estado")?.trim() || "";

    const viajes = await prisma.viajeDistribucion.findMany({
      where: {
        AND: [
          estado ? { estado } : {},
          busqueda
            ? {
                OR: [
                  { codigo: { contains: busqueda, mode: "insensitive" } },
                  { origen: { contains: busqueda, mode: "insensitive" } },
                  { destino: { contains: busqueda, mode: "insensitive" } },
                  {
                    camion: {
                      nombre: { contains: busqueda, mode: "insensitive" },
                    },
                  },
                  {
                    conductor: {
                      is: {
                        OR: [
                          {
                            nombres: {
                              contains: busqueda,
                              mode: "insensitive",
                            },
                          },
                          {
                            apellidos: {
                              contains: busqueda,
                              mode: "insensitive",
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              }
            : {},
        ],
      },
      include: {
        camion: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            placa: true,
            marca: true,
            modelo: true,
            estado: true,
          },
        },
        conductor: {
          select: {
            id: true,
            nombres: true,
            apellidos: true,
            ci: true,
            telefono: true,
            cargo: true,
            estado: true,
          },
        },
        _count: {
          select: { entregas: true },
        },
      },
      orderBy: { fechaProgramada: "desc" },
    });

    return NextResponse.json(viajes);
  } catch (error) {
    console.error("Error al consultar viajes:", error);
    return NextResponse.json(
      { error: "No se pudieron consultar los viajes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const datos = await request.json();

    const fechaProgramada = fechaValida(datos.fechaProgramada);
    const camionId =
      typeof datos.camionId === "string" ? datos.camionId.trim() : "";
    const conductorId =
      typeof datos.conductorId === "string" && datos.conductorId.trim()
        ? datos.conductorId.trim()
        : null;

    const origen =
      typeof datos.origen === "string" ? datos.origen.trim() : "";
    const destino =
      typeof datos.destino === "string" ? datos.destino.trim() : "";

    if (!fechaProgramada || !camionId) {
      return NextResponse.json(
        { error: "La fecha programada y el camión son obligatorios." },
        { status: 400 }
      );
    }

    const camion = await prisma.activoOperativo.findUnique({
      where: { id: camionId },
    });

    if (!camion || camion.tipo !== "Camión") {
      return NextResponse.json(
        { error: "El vehículo seleccionado no está registrado como camión." },
        { status: 400 }
      );
    }

    if (camion.estado !== "Activo") {
      return NextResponse.json(
        { error: "No se puede asignar un camión que no esté activo." },
        { status: 400 }
      );
    }

    if (conductorId) {
      const conductor = await prisma.empleado.findUnique({
        where: { id: conductorId },
      });

      if (!conductor || conductor.estado !== "Activo") {
        return NextResponse.json(
          { error: "El conductor no existe o no está activo." },
          { status: 400 }
        );
      }
    }

    const ultimoViaje = await prisma.viajeDistribucion.findFirst({
      orderBy: { createdAt: "desc" },
      select: { codigo: true },
    });

    const siguienteNumero = ultimoViaje
      ? Number(ultimoViaje.codigo.replace("VIA-", "")) + 1
      : 1;

    const codigo = `VIA-${String(
      Number.isFinite(siguienteNumero) ? siguienteNumero : Date.now()
    ).padStart(5, "0")}`;

    const viaje = await prisma.viajeDistribucion.create({
      data: {
        codigo,
        fechaProgramada,
        camionId,
        conductorId,
        origen: origen || null,
        destino: destino || null,
        estado: "Programado",
        observaciones:
          typeof datos.observaciones === "string" &&
          datos.observaciones.trim()
            ? datos.observaciones.trim()
            : null,
      },
      include: {
        camion: true,
        conductor: true,
      },
    });

    return NextResponse.json(viaje, { status: 201 });
  } catch (error) {
    console.error("Error al programar viaje:", error);
    return NextResponse.json(
      { error: "No se pudo programar el viaje." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const datos = await request.json();

    const id = typeof datos.id === "string" ? datos.id.trim() : "";

    if (!id) {
      return NextResponse.json(
        { error: "El identificador del viaje es obligatorio." },
        { status: 400 }
      );
    }

    const viajeExistente = await prisma.viajeDistribucion.findUnique({
      where: { id },
    });

    if (!viajeExistente) {
      return NextResponse.json(
        { error: "El viaje solicitado no existe." },
        { status: 404 }
      );
    }

    const nuevoEstado =
      typeof datos.estado === "string"
        ? datos.estado.trim()
        : viajeExistente.estado;

    if (!estadosPermitidos.includes(nuevoEstado)) {
      return NextResponse.json(
        { error: "El estado seleccionado no es válido." },
        { status: 400 }
      );
    }

    const camionId =
      typeof datos.camionId === "string"
        ? datos.camionId.trim()
        : viajeExistente.camionId;

    const conductorId =
      datos.conductorId === null || datos.conductorId === ""
        ? null
        : typeof datos.conductorId === "string"
          ? datos.conductorId.trim()
          : viajeExistente.conductorId;

    const camion = await prisma.activoOperativo.findUnique({
      where: { id: camionId },
    });

    if (!camion || camion.tipo !== "Camión") {
      return NextResponse.json(
        { error: "El vehículo seleccionado no es un camión válido." },
        { status: 400 }
      );
    }

    if (camion.estado !== "Activo") {
      return NextResponse.json(
        { error: "El camión seleccionado no está activo." },
        { status: 400 }
      );
    }

    if (conductorId) {
      const conductor = await prisma.empleado.findUnique({
        where: { id: conductorId },
      });

      if (!conductor || conductor.estado !== "Activo") {
        return NextResponse.json(
          { error: "El conductor no existe o no está activo." },
          { status: 400 }
        );
      }
    }

    const fechaInicio =
      datos.fechaInicio === undefined
        ? viajeExistente.fechaInicio
        : datos.fechaInicio === null
          ? null
          : fechaValida(datos.fechaInicio);

    const fechaFin =
      datos.fechaFin === undefined
        ? viajeExistente.fechaFin
        : datos.fechaFin === null
          ? null
          : fechaValida(datos.fechaFin);

    if (
      (datos.fechaInicio !== undefined &&
        datos.fechaInicio !== null &&
        !fechaInicio) ||
      (datos.fechaFin !== undefined &&
        datos.fechaFin !== null &&
        !fechaFin)
    ) {
      return NextResponse.json(
        { error: "Una de las fechas proporcionadas no es válida." },
        { status: 400 }
      );
    }

    const viaje = await prisma.viajeDistribucion.update({
      where: { id },
      data: {
        estado: nuevoEstado,
        camionId,
        conductorId,
        ...(datos.fechaInicio !== undefined ? { fechaInicio } : {}),
        ...(datos.fechaFin !== undefined ? { fechaFin } : {}),
        ...(datos.origen !== undefined
          ? {
              origen:
                typeof datos.origen === "string" && datos.origen.trim()
                  ? datos.origen.trim()
                  : null,
            }
          : {}),
        ...(datos.destino !== undefined
          ? {
              destino:
                typeof datos.destino === "string" && datos.destino.trim()
                  ? datos.destino.trim()
                  : null,
            }
          : {}),
        ...(datos.observaciones !== undefined
          ? {
              observaciones:
                typeof datos.observaciones === "string" &&
                datos.observaciones.trim()
                  ? datos.observaciones.trim()
                  : null,
            }
          : {}),
      },
      include: {
        camion: true,
        conductor: true,
      },
    });

    return NextResponse.json(viaje);
  } catch (error) {
    console.error("Error al actualizar viaje:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el viaje." },
      { status: 500 }
    );
  }
}
