import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const ESTADOS = ["Vigente", "Anulado", "Archivado", "Pendiente"];
const MONEDAS = ["BOB", "USD"];

function errorRespuesta(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

function serializarDocumento(documento: any) {
  return {
    ...documento,
    monto:
      documento.monto === null || documento.monto === undefined
        ? null
        : Number(documento.monto),
  };
}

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

  return fecha;
}

async function validarComprobante(comprobanteId: unknown) {
  if (comprobanteId === null || comprobanteId === "") {
    return null;
  }

  if (typeof comprobanteId !== "string") {
    throw new Error("El comprobante seleccionado no es válido.");
  }

  const comprobante = await prisma.comprobanteContable.findUnique({
    where: { id: comprobanteId },
    select: { id: true },
  });

  if (!comprobante) {
    throw new Error("El comprobante contable seleccionado no existe.");
  }

  return comprobante.id;
}

export async function GET(request: NextRequest) {
  try {
    const parametros = request.nextUrl.searchParams;

    const tipo = parametros.get("tipo");
    const estado = parametros.get("estado");
    const busqueda = parametros.get("busqueda")?.trim();

    const documentos = await prisma.documentoContable.findMany({
      where: {
        ...(tipo && tipo !== "Todos" ? { tipo } : {}),
        ...(estado && estado !== "Todos" ? { estado } : {}),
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
                  descripcion: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  emisor: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  observaciones: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        comprobante: {
          select: {
            id: true,
            numero: true,
            fecha: true,
            concepto: true,
            estado: true,
          },
        },
      },
      orderBy: [
        { fechaEmision: "desc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json(documentos.map(serializarDocumento));
  } catch (error) {
    console.error("Error al consultar documentación contable:", error);
    return errorRespuesta(
      "No se pudo consultar la documentación contable.",
      500
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const datos = await request.json();

    const {
      tipo,
      numero,
      fechaEmision,
      emisor,
      descripcion,
      monto,
      moneda,
      estado,
      observaciones,
      comprobanteId,
    } = datos;

    if (
      typeof tipo !== "string" ||
      !tipo.trim() ||
      typeof descripcion !== "string" ||
      !descripcion.trim()
    ) {
      return errorRespuesta(
        "El tipo y la descripción del documento son obligatorios."
      );
    }

    const fecha = fechaValida(fechaEmision);

    if (!fecha) {
      return errorRespuesta("La fecha de emisión no es válida.");
    }

    let montoNumerico: number | null = null;

    if (monto !== null && monto !== undefined && monto !== "") {
      montoNumerico = Number(monto);

      if (!Number.isFinite(montoNumerico) || montoNumerico < 0) {
        return errorRespuesta("El monto debe ser un número válido mayor o igual a cero.");
      }
    }

    const monedaFinal = moneda || "BOB";

    if (!MONEDAS.includes(monedaFinal)) {
      return errorRespuesta("La moneda seleccionada no es válida.");
    }

    const estadoFinal = estado || "Vigente";

    if (!ESTADOS.includes(estadoFinal)) {
      return errorRespuesta("El estado del documento no es válido.");
    }

    const comprobanteValidado =
      await validarComprobante(comprobanteId);

    const documento = await prisma.documentoContable.create({
      data: {
        tipo: tipo.trim(),
        numero:
          typeof numero === "string" && numero.trim()
            ? numero.trim()
            : null,
        fechaEmision: fecha,
        emisor:
          typeof emisor === "string" && emisor.trim()
            ? emisor.trim()
            : null,
        descripcion: descripcion.trim(),
        monto: montoNumerico,
        moneda: monedaFinal,
        estado: estadoFinal,
        observaciones:
          typeof observaciones === "string" && observaciones.trim()
            ? observaciones.trim()
            : null,
        comprobanteId: comprobanteValidado,
      },
      include: {
        comprobante: {
          select: {
            id: true,
            numero: true,
            fecha: true,
            concepto: true,
            estado: true,
          },
        },
      },
    });

    return NextResponse.json(serializarDocumento(documento), {
      status: 201,
    });
  } catch (error) {
    console.error("Error al registrar documento:", error);

    if (error instanceof Error && error.message.includes("comprobante")) {
      return errorRespuesta(error.message);
    }

    return errorRespuesta(
      "No se pudo registrar el documento contable.",
      500
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const datos = await request.json();
    const { id } = datos;

    if (typeof id !== "string" || !id.trim()) {
      return errorRespuesta("El identificador del documento es obligatorio.");
    }

    const existente = await prisma.documentoContable.findUnique({
      where: { id },
    });

    if (!existente) {
      return errorRespuesta("El documento contable no existe.", 404);
    }

    const cambios: Record<string, unknown> = {};

    if (datos.tipo !== undefined) {
      if (typeof datos.tipo !== "string" || !datos.tipo.trim()) {
        return errorRespuesta("El tipo de documento no es válido.");
      }
      cambios.tipo = datos.tipo.trim();
    }

    if (datos.numero !== undefined) {
      cambios.numero =
        typeof datos.numero === "string" && datos.numero.trim()
          ? datos.numero.trim()
          : null;
    }

    if (datos.fechaEmision !== undefined) {
      const fecha = fechaValida(datos.fechaEmision);

      if (!fecha) {
        return errorRespuesta("La fecha de emisión no es válida.");
      }

      cambios.fechaEmision = fecha;
    }

    if (datos.emisor !== undefined) {
      cambios.emisor =
        typeof datos.emisor === "string" && datos.emisor.trim()
          ? datos.emisor.trim()
          : null;
    }

    if (datos.descripcion !== undefined) {
      if (
        typeof datos.descripcion !== "string" ||
        !datos.descripcion.trim()
      ) {
        return errorRespuesta("La descripción no puede estar vacía.");
      }

      cambios.descripcion = datos.descripcion.trim();
    }

    if (datos.monto !== undefined) {
      if (datos.monto === null || datos.monto === "") {
        cambios.monto = null;
      } else {
        const monto = Number(datos.monto);

        if (!Number.isFinite(monto) || monto < 0) {
          return errorRespuesta("El monto debe ser válido y no negativo.");
        }

        cambios.monto = monto;
      }
    }

    if (datos.moneda !== undefined) {
      if (!MONEDAS.includes(datos.moneda)) {
        return errorRespuesta("La moneda seleccionada no es válida.");
      }

      cambios.moneda = datos.moneda;
    }

    if (datos.estado !== undefined) {
      if (!ESTADOS.includes(datos.estado)) {
        return errorRespuesta("El estado del documento no es válido.");
      }

      cambios.estado = datos.estado;
    }

    if (datos.observaciones !== undefined) {
      cambios.observaciones =
        typeof datos.observaciones === "string" &&
        datos.observaciones.trim()
          ? datos.observaciones.trim()
          : null;
    }

    if (datos.comprobanteId !== undefined) {
      cambios.comprobanteId =
        await validarComprobante(datos.comprobanteId);
    }

    const documento = await prisma.documentoContable.update({
      where: { id },
      data: cambios,
      include: {
        comprobante: {
          select: {
            id: true,
            numero: true,
            fecha: true,
            concepto: true,
            estado: true,
          },
        },
      },
    });

    return NextResponse.json(serializarDocumento(documento));
  } catch (error) {
    console.error("Error al actualizar documento:", error);

    if (error instanceof Error && error.message.includes("comprobante")) {
      return errorRespuesta(error.message);
    }

    return errorRespuesta(
      "No se pudo actualizar el documento contable.",
      500
    );
  }
}