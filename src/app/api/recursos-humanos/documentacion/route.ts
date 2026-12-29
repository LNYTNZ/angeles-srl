
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/auth/session";
import { eliminarArchivoRRHH } from "@/lib/documentos/storage-recursos-humanos";

export const runtime = "nodejs";

const ESTADOS_VALIDOS = [
  "Vigente",
  "Vencido",
  "Archivado",
  "Pendiente",
];

function respuestaError(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

function fechaValida(valor: unknown): Date | null | undefined {
  if (valor === null || valor === "") return null;
  if (typeof valor !== "string") return undefined;

  const fecha = new Date(`${valor}T00:00:00`);

  if (Number.isNaN(fecha.getTime())) return undefined;

  return fecha;
}

function manejarError(error: unknown) {
  const mensaje =
    error instanceof Error ? error.message : "Error interno del servidor.";

  if (mensaje.startsWith("No autorizado")) {
    return respuestaError(mensaje, 401);
  }

  console.error("Error en documentación de RRHH:", error);
  return respuestaError("No se pudo procesar la solicitud.", 500);
}

// GET: consultar documentos del personal.
export async function GET(request: NextRequest) {
  try {
    await exigirSesion();

    const parametros = request.nextUrl.searchParams;

    const empleadoId = parametros.get("empleadoId");
    const tipo = parametros.get("tipo");
    const estado = parametros.get("estado");
    const busqueda = parametros.get("busqueda")?.trim();

    const where: Record<string, unknown> = {};

    if (empleadoId) {
      where.empleadoId = empleadoId;
    }

    if (tipo && tipo !== "Todos") {
      where.tipo = tipo;
    }

    if (estado && estado !== "Todos") {
      where.estado = estado;
    }

    if (busqueda) {
      where.OR = [
        {
          titulo: {
            contains: busqueda,
            mode: "insensitive",
          },
        },
        {
          descripcion: {
            contains: busqueda,
            mode: "insensitive",
          },
        },
        {
          empleado: {
            is: {
              nombres: {
                contains: busqueda,
                mode: "insensitive",
              },
            },
          },
        },
        {
          empleado: {
            is: {
              apellidos: {
                contains: busqueda,
                mode: "insensitive",
              },
            },
          },
        },
        {
          empleado: {
            is: {
              ci: {
                contains: busqueda,
                mode: "insensitive",
              },
            },
          },
        },
      ];
    }

    const documentos = await prisma.documentoEmpleado.findMany({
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
            estado: true,
          },
        },
        adjuntos: {
          select: {
            id: true,
            nombreOriginal: true,
            tipoMime: true,
            extension: true,
            tamanoBytes: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
      orderBy: [
        { fechaVencimiento: "asc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json(documentos);
  } catch (error) {
    return manejarError(error);
  }
}

// POST: registrar un documento.
export async function POST(request: NextRequest) {
  try {
    await exigirSesion();

    const datos = await request.json();

    const empleadoId =
      typeof datos.empleadoId === "string"
        ? datos.empleadoId.trim()
        : "";

    const tipo =
      typeof datos.tipo === "string" ? datos.tipo.trim() : "";

    const titulo =
      typeof datos.titulo === "string" ? datos.titulo.trim() : "";

    const descripcion =
      typeof datos.descripcion === "string"
        ? datos.descripcion.trim()
        : "";

    const estado = datos.estado || "Vigente";

    if (!empleadoId) {
      return respuestaError("Debes seleccionar un trabajador.");
    }

    if (!tipo) {
      return respuestaError("Debes indicar el tipo de documento.");
    }

    if (!titulo) {
      return respuestaError("Debes indicar el título del documento.");
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return respuestaError("El estado del documento no es válido.");
    }

    const empleado = await prisma.empleado.findUnique({
      where: { id: empleadoId },
      select: { id: true },
    });

    if (!empleado) {
      return respuestaError("El trabajador seleccionado no existe.", 404);
    }

    const fechaEmision = fechaValida(datos.fechaEmision);
    const fechaVencimiento = fechaValida(datos.fechaVencimiento);

    if (fechaEmision === undefined || fechaVencimiento === undefined) {
      return respuestaError("Una de las fechas indicadas no es válida.");
    }

    if (
      fechaEmision &&
      fechaVencimiento &&
      fechaVencimiento < fechaEmision
    ) {
      return respuestaError(
        "La fecha de vencimiento no puede ser anterior a la fecha de emisión."
      );
    }

    const documento = await prisma.documentoEmpleado.create({
      data: {
        empleadoId,
        tipo,
        titulo,
        descripcion: descripcion || null,
        fechaEmision,
        fechaVencimiento,
        estado,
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
            estado: true,
          },
        },
        adjuntos: true,
      },
    });

    return NextResponse.json(
      {
        mensaje: "Documento registrado correctamente.",
        documento,
      },
      { status: 201 }
    );
  } catch (error) {
    return manejarError(error);
  }
}

// PATCH: actualizar un documento existente.
export async function PATCH(request: NextRequest) {
  try {
    await exigirSesion();

    const datos = await request.json();

    const id =
      typeof datos.id === "string" ? datos.id.trim() : "";

    if (!id) {
      return respuestaError("Debes indicar el documento que deseas editar.");
    }

    const existente = await prisma.documentoEmpleado.findUnique({
      where: { id },
      select: {
        id: true,
        empleadoId: true,
        fechaEmision: true,
        fechaVencimiento: true,
      },
    });

    if (!existente) {
      return respuestaError("El documento no existe.", 404);
    }

    const actualizacion: {
      empleadoId?: string;
      tipo?: string;
      titulo?: string;
      descripcion?: string | null;
      fechaEmision?: Date | null;
      fechaVencimiento?: Date | null;
      estado?: string;
    } = {};

    if (datos.empleadoId !== undefined) {
      if (
        typeof datos.empleadoId !== "string" ||
        !datos.empleadoId.trim()
      ) {
        return respuestaError("El trabajador seleccionado no es válido.");
      }

      const empleado = await prisma.empleado.findUnique({
        where: { id: datos.empleadoId },
        select: { id: true },
      });

      if (!empleado) {
        return respuestaError("El trabajador seleccionado no existe.", 404);
      }

      actualizacion.empleadoId = datos.empleadoId.trim();
    }

    if (datos.tipo !== undefined) {
      if (typeof datos.tipo !== "string" || !datos.tipo.trim()) {
        return respuestaError("El tipo de documento es obligatorio.");
      }

      actualizacion.tipo = datos.tipo.trim();
    }

    if (datos.titulo !== undefined) {
      if (typeof datos.titulo !== "string" || !datos.titulo.trim()) {
        return respuestaError("El título del documento es obligatorio.");
      }

      actualizacion.titulo = datos.titulo.trim();
    }

    if (datos.descripcion !== undefined) {
      actualizacion.descripcion =
        typeof datos.descripcion === "string"
          ? datos.descripcion.trim() || null
          : null;
    }

    if (datos.estado !== undefined) {
      if (!ESTADOS_VALIDOS.includes(datos.estado)) {
        return respuestaError("El estado del documento no es válido.");
      }

      actualizacion.estado = datos.estado;
    }

    if (datos.fechaEmision !== undefined) {
      const fecha = fechaValida(datos.fechaEmision);

      if (fecha === undefined) {
        return respuestaError("La fecha de emisión no es válida.");
      }

      actualizacion.fechaEmision = fecha;
    }

    if (datos.fechaVencimiento !== undefined) {
      const fecha = fechaValida(datos.fechaVencimiento);

      if (fecha === undefined) {
        return respuestaError("La fecha de vencimiento no es válida.");
      }

      actualizacion.fechaVencimiento = fecha;
    }

    const emision =
      actualizacion.fechaEmision !== undefined
        ? actualizacion.fechaEmision
        : existente.fechaEmision;

    const vencimiento =
      actualizacion.fechaVencimiento !== undefined
        ? actualizacion.fechaVencimiento
        : existente.fechaVencimiento;

    if (emision && vencimiento && vencimiento < emision) {
      return respuestaError(
        "La fecha de vencimiento no puede ser anterior a la fecha de emisión."
      );
    }

    const documento = await prisma.documentoEmpleado.update({
      where: { id },
      data: actualizacion,
      include: {
        empleado: {
          select: {
            id: true,
            ci: true,
            nombres: true,
            apellidos: true,
            cargo: true,
            area: true,
            estado: true,
          },
        },
        adjuntos: true,
      },
    });

    return NextResponse.json({
      mensaje: "Documento actualizado correctamente.",
      documento,
    });
  } catch (error) {
    return manejarError(error);
  }
}
// DELETE: eliminar un documento y todos sus archivos adjuntos.
export async function DELETE(request: NextRequest) {
  try {
    await exigirSesion();

    const id = request.nextUrl.searchParams.get("id")?.trim();

    if (!id) {
      return respuestaError(
        "Debes indicar el documento que deseas eliminar."
      );
    }

    const documento = await prisma.documentoEmpleado.findUnique({
      where: { id },
      include: {
        adjuntos: {
          select: {
            nombreAlmacenado: true,
          },
        },
      },
    });

    if (!documento) {
      return respuestaError("El documento no existe.", 404);
    }

    // Eliminar primero los archivos físicos asociados.
    for (const adjunto of documento.adjuntos) {
      await eliminarArchivoRRHH(adjunto.nombreAlmacenado);
    }

    // Eliminar el documento y sus registros de adjuntos.
    // La relación onDelete: Cascade elimina los adjuntos en PostgreSQL.
    await prisma.documentoEmpleado.delete({
      where: { id },
    });

    return NextResponse.json({
      mensaje: "Documento y archivos adjuntos eliminados correctamente.",
    });
  } catch (error) {
    return manejarError(error);
  }
}