
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";

const TIPOS = ["Ingreso", "Egreso", "Traspaso", "Ajuste", "Apertura"];

function errorRespuesta(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

function convertirMonto(valor: unknown): number | null {
  const monto = Number(valor);

  if (!Number.isFinite(monto) || monto < 0) {
    return null;
  }

  return Math.round((monto + Number.EPSILON) * 100) / 100;
}

async function generarNumero(tx: Prisma.TransactionClient) {
  const ultimo = await tx.comprobanteContable.findFirst({
    orderBy: { createdAt: "desc" },
    select: { numero: true },
  });

  const siguiente = ultimo
    ? Number(ultimo.numero.replace("CC-", "")) + 1
    : 1;

  if (!Number.isSafeInteger(siguiente) || siguiente < 1) {
    throw new Error("No se pudo generar la numeración del comprobante.");
  }

  return `CC-${String(siguiente).padStart(6, "0")}`;
}

function validarDetalles(detalles: unknown) {
  if (!Array.isArray(detalles) || detalles.length < 2) {
    return {
      error: "El comprobante debe tener al menos dos líneas contables.",
    };
  }

  let totalDebe = 0;
  let totalHaber = 0;

  const lineas = [];

  for (const detalle of detalles) {
    if (!detalle || typeof detalle !== "object") {
      return {
        error: "Una línea del comprobante no es válida.",
      };
    }

    const d = detalle as Record<string, unknown>;

    const cuentaId = String(d.cuentaId || "");
    const descripcion = String(d.descripcion || "").trim();
    const debe = convertirMonto(d.debe);
    const haber = convertirMonto(d.haber);

    if (!cuentaId) {
      return {
        error: "Cada línea debe tener una cuenta contable.",
      };
    }

    if (debe === null || haber === null) {
      return {
        error: "Los importes deben ser números iguales o mayores a cero.",
      };
    }

    if (debe > 0 && haber > 0) {
      return {
        error: "Una línea no puede tener Debe y Haber simultáneamente.",
      };
    }

    if (debe === 0 && haber === 0) {
      return {
        error: "Cada línea debe tener un importe en Debe o Haber.",
      };
    }

    totalDebe += debe;
    totalHaber += haber;

    lineas.push({
      cuentaId,
      descripcion: descripcion || null,
      debe: new Prisma.Decimal(debe.toFixed(2)),
      haber: new Prisma.Decimal(haber.toFixed(2)),
    });
  }

  totalDebe = Number(totalDebe.toFixed(2));
  totalHaber = Number(totalHaber.toFixed(2));

  if (Math.abs(totalDebe - totalHaber) > 0.001) {
    return {
      error: `El comprobante no está cuadrado. Debe: ${totalDebe.toFixed(2)} | Haber: ${totalHaber.toFixed(2)}.`,
    };
  }

  return {
    lineas,
    totalDebe,
    totalHaber,
  };
}

async function validarCuentas(
  tx: Prisma.TransactionClient,
  detalles: { cuentaId: string }[],
) {
  const ids = [...new Set(detalles.map((d) => d.cuentaId))];

  const cuentas = await tx.planCuenta.findMany({
    where: {
      id: { in: ids },
    },
    select: {
      id: true,
      activa: true,
      aceptaMovimientos: true,
    },
  });

  if (cuentas.length !== ids.length) {
    throw new Error("Una o más cuentas contables no existen.");
  }

  if (cuentas.some((c) => !c.activa)) {
    throw new Error("No se pueden utilizar cuentas inactivas.");
  }

  if (cuentas.some((c) => !c.aceptaMovimientos)) {
    throw new Error(
      "No se pueden registrar movimientos en cuentas agrupadoras. Selecciona una subcuenta.",
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const estado = searchParams.get("estado");
    const tipo = searchParams.get("tipo");
    const busqueda = searchParams.get("busqueda");

    const comprobantes = await prisma.comprobanteContable.findMany({
      where: {
        ...(estado && estado !== "Todos" ? { estado } : {}),
        ...(tipo && tipo !== "Todos" ? { tipo } : {}),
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
                  concepto: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        detalles: {
          include: {
            cuenta: {
              select: {
                id: true,
                codigo: true,
                nombre: true,
                tipo: true,
              },
            },
          },
        },
      },
      orderBy: [
        { fecha: "desc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json(comprobantes);
  } catch (error) {
    console.error("Error al consultar comprobantes:", error);

    return errorRespuesta(
      "No se pudieron consultar los comprobantes.",
      500,
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const datos = await request.json();

    const fecha = new Date(datos.fecha);
    const tipo = String(datos.tipo || "");
    const concepto = String(datos.concepto || "").trim();
    const observaciones = String(datos.observaciones || "").trim();
    const estadoSolicitado = String(datos.estado || "Borrador");

    if (!datos.fecha || Number.isNaN(fecha.getTime())) {
      return errorRespuesta("La fecha del comprobante no es válida.");
    }

    if (!TIPOS.includes(tipo)) {
      return errorRespuesta("El tipo de comprobante no es válido.");
    }

    if (!concepto) {
      return errorRespuesta("El concepto es obligatorio.");
    }

    if (!["Borrador", "Contabilizado"].includes(estadoSolicitado)) {
      return errorRespuesta("El estado solicitado no es válido.");
    }

    const validacion = validarDetalles(datos.detalles);

    if ("error" in validacion) {
      return errorRespuesta(String(validacion.error));
    }

    const resultado = await prisma.$transaction(async (tx) => {
      await validarCuentas(tx, validacion.lineas);

      const numero = await generarNumero(tx);

      return tx.comprobanteContable.create({
        data: {
          numero,
          fecha,
          tipo,
          concepto,
          observaciones: observaciones || null,
          estado: estadoSolicitado,
          totalDebe: new Prisma.Decimal(
            validacion.totalDebe.toFixed(2),
          ),
          totalHaber: new Prisma.Decimal(
            validacion.totalHaber.toFixed(2),
          ),
          detalles: {
            create: validacion.lineas,
          },
        },
        include: {
          detalles: {
            include: {
              cuenta: true,
            },
          },
        },
      });
    });

    return NextResponse.json(resultado, {
      status: 201,
    });
  } catch (error) {
    console.error("Error al registrar comprobante:", error);

    return errorRespuesta(
      error instanceof Error
        ? error.message
        : "No se pudo registrar el comprobante.",
      400,
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const datos = await request.json();
    const id = String(datos.id || "");

    if (!id) {
      return errorRespuesta(
        "Falta el identificador del comprobante.",
      );
    }

    const existente = await prisma.comprobanteContable.findUnique({
      where: { id },
      select: {
        id: true,
        estado: true,
        origen: true,
        referenciaOrigen: true,
      },
    });

    if (!existente) {
      return errorRespuesta(
        "El comprobante no existe.",
        404,
      );
    }

    // Protección de comprobantes generados automáticamente.
    if (existente.origen !== null) {
      return errorRespuesta(
        "Este comprobante fue generado automáticamente y no puede modificarse manualmente.",
        403,
      );
    }

    // Contabilizar un comprobante manual.
    if (datos.accion === "contabilizar") {
      if (existente.estado !== "Borrador") {
        return errorRespuesta(
          "Solo se pueden contabilizar comprobantes en borrador.",
        );
      }

      const actualizado = await prisma.comprobanteContable.update({
        where: { id },
        data: {
          estado: "Contabilizado",
        },
      });

      return NextResponse.json(actualizado);
    }

    // Editar un comprobante manual.
    if (existente.estado !== "Borrador") {
      return errorRespuesta(
        "Solo se pueden editar comprobantes en borrador.",
      );
    }

    const fecha = new Date(datos.fecha);
    const tipo = String(datos.tipo || "");
    const concepto = String(datos.concepto || "").trim();
    const observaciones = String(datos.observaciones || "").trim();

    if (!datos.fecha || Number.isNaN(fecha.getTime())) {
      return errorRespuesta(
        "La fecha del comprobante no es válida.",
      );
    }

    if (!TIPOS.includes(tipo)) {
      return errorRespuesta(
        "El tipo de comprobante no es válido.",
      );
    }

    if (!concepto) {
      return errorRespuesta(
        "El concepto es obligatorio.",
      );
    }

    const validacion = validarDetalles(datos.detalles);

    if ("error" in validacion) {
      return errorRespuesta(String(validacion.error));
    }

    const actualizado = await prisma.$transaction(async (tx) => {
      // Volver a comprobar el origen dentro de la transacción.
      const comprobanteActual = await tx.comprobanteContable.findUnique({
        where: { id },
        select: {
          estado: true,
          origen: true,
        },
      });

      if (!comprobanteActual) {
        throw new Error("COMPROBANTE_NO_ENCONTRADO");
      }

      if (comprobanteActual.origen !== null) {
        throw new Error("COMPROBANTE_AUTOMATICO");
      }

      if (comprobanteActual.estado !== "Borrador") {
        throw new Error("COMPROBANTE_NO_EDITABLE");
      }

      await validarCuentas(tx, validacion.lineas);

      await tx.detalleComprobante.deleteMany({
        where: {
          comprobanteId: id,
        },
      });

      return tx.comprobanteContable.update({
        where: { id },
        data: {
          fecha,
          tipo,
          concepto,
          observaciones: observaciones || null,
          totalDebe: new Prisma.Decimal(
            validacion.totalDebe.toFixed(2),
          ),
          totalHaber: new Prisma.Decimal(
            validacion.totalHaber.toFixed(2),
          ),
          detalles: {
            create: validacion.lineas,
          },
        },
        include: {
          detalles: {
            include: {
              cuenta: true,
            },
          },
        },
      });
    });

    return NextResponse.json(actualizado);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "COMPROBANTE_AUTOMATICO") {
        return errorRespuesta(
          "Este comprobante fue generado automáticamente y no puede modificarse manualmente.",
          403,
        );
      }

      if (error.message === "COMPROBANTE_NO_ENCONTRADO") {
        return errorRespuesta(
          "El comprobante no existe.",
          404,
        );
      }

      if (error.message === "COMPROBANTE_NO_EDITABLE") {
        return errorRespuesta(
          "Solo se pueden editar comprobantes en borrador.",
          400,
        );
      }
    }

    console.error("Error al actualizar comprobante:", error);

    return errorRespuesta(
      error instanceof Error
        ? error.message
        : "No se pudo actualizar el comprobante.",
      400,
    );
  }
}
