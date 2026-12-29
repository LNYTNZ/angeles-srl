
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const ESTADOS = ["Llenas", "Vacias", "Observadas"];

const TIPOS_MOVIMIENTO = [
  "Abastecimiento",
  "Intercambio",
  "Venta",
  "Devolucion",
  "Traslado",
  "Ajuste",
  "Ingreso",
  "Salida",
];

function textoValido(valor: unknown, maximo = 200) {
  return (
    typeof valor === "string" &&
    valor.trim().length > 0 &&
    valor.trim().length <= maximo
  );
}

function fechaValida(valor: unknown): Date | null {
  if (typeof valor !== "string" || !valor.trim()) return null;

  const fecha = new Date(valor);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function esEstado(valor: unknown): valor is string {
  return typeof valor === "string" && ESTADOS.includes(valor);
}

async function obtenerInventario(
  tx: Pick<typeof prisma, "inventarioGarrafas">
) {
  let inventario = await tx.inventarioGarrafas.findUnique({
    where: { id: "principal" },
  });

  if (!inventario) {
    inventario = await tx.inventarioGarrafas.create({
      data: { id: "principal" },
    });
  }

  return inventario;
}

// CONSULTAR INVENTARIO E HISTORIAL

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const tipoMovimiento = searchParams.get("tipoMovimiento");
    const busqueda = searchParams.get("busqueda");

    const inventario = await obtenerInventario(prisma);

    const movimientos = await prisma.movimientoGarrafas.findMany({
      where: {
        ...(tipoMovimiento ? { tipoMovimiento } : {}),
        ...(busqueda
          ? {
              OR: [
                {
                  responsable: {
                    contains: busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  referencia: {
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
        activo: true,
      },
      orderBy: {
        fecha: "desc",
      },
    });

    return NextResponse.json({
      inventario,
      movimientos,
    });
  } catch (error) {
    console.error("Error al consultar inventario:", error);

    return NextResponse.json(
      { error: "No se pudo consultar el inventario." },
      { status: 500 }
    );
  }
}

// REGISTRAR MOVIMIENTO Y ACTUALIZAR EXISTENCIAS

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      tipoMovimiento,
      estadoOrigen,
      estadoDestino,
      cantidad,
      fecha,
      responsable,
      referencia,
      observaciones,
      activoId,
    } = body;

    if (
      !textoValido(tipoMovimiento, 50) ||
      !TIPOS_MOVIMIENTO.includes(tipoMovimiento)
    ) {
      return NextResponse.json(
        { error: "Tipo de movimiento inválido." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(cantidad) ||
      cantidad <= 0 ||
      cantidad > 100000
    ) {
      return NextResponse.json(
        { error: "La cantidad debe ser un entero positivo." },
        { status: 400 }
      );
    }

    const fechaMovimiento = fechaValida(fecha);

    if (!fechaMovimiento) {
      return NextResponse.json(
        { error: "La fecha del movimiento es inválida." },
        { status: 400 }
      );
    }

    if (!textoValido(responsable, 150)) {
      return NextResponse.json(
        { error: "Debe indicar un responsable válido." },
        { status: 400 }
      );
    }

    const tiposConOrigen = [
      "Intercambio",
      "Venta",
      "Traslado",
      "Ajuste",
      "Salida",
    ];

    const tiposConDestino = [
      "Abastecimiento",
      "Intercambio",
      "Devolucion",
      "Traslado",
      "Ajuste",
      "Ingreso",
    ];

    if (
      tiposConOrigen.includes(tipoMovimiento) &&
      !esEstado(estadoOrigen)
    ) {
      return NextResponse.json(
        { error: "Debe seleccionar un estado de origen válido." },
        { status: 400 }
      );
    }

    if (
      tiposConDestino.includes(tipoMovimiento) &&
      !esEstado(estadoDestino)
    ) {
      return NextResponse.json(
        { error: "Debe seleccionar un estado de destino válido." },
        { status: 400 }
      );
    }

    if (
      referencia !== undefined &&
      referencia !== null &&
      (typeof referencia !== "string" || referencia.length > 150)
    ) {
      return NextResponse.json(
        { error: "La referencia no es válida." },
        { status: 400 }
      );
    }

    if (
      observaciones !== undefined &&
      observaciones !== null &&
      (typeof observaciones !== "string" || observaciones.length > 2000)
    ) {
      return NextResponse.json(
        { error: "Las observaciones no son válidas." },
        { status: 400 }
      );
    }

    if (
      activoId !== undefined &&
      activoId !== null &&
      (typeof activoId !== "string" || !activoId.trim())
    ) {
      return NextResponse.json(
        { error: "El camión seleccionado no es válido." },
        { status: 400 }
      );
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const inventario = await obtenerInventario(tx);

      if (activoId) {
        const activo = await tx.activoOperativo.findUnique({
          where: { id: activoId },
        });

        if (!activo || activo.tipo !== "Camión") {
          throw new Error("CAMION_INVALIDO");
        }
      }

      const existencias: Record<string, number> = {
        Llenas: inventario.llenas,
        Vacias: inventario.vacias,
        Observadas: inventario.observadas,
      };

      if (estadoOrigen) {
        if (existencias[estadoOrigen] < cantidad) {
          throw new Error("EXISTENCIAS_INSUFICIENTES");
        }

        existencias[estadoOrigen] -= cantidad;
      }

      if (estadoDestino) {
        existencias[estadoDestino] += cantidad;
      }

      if (tipoMovimiento === "Ajuste" && !estadoOrigen && !estadoDestino) {
        throw new Error("AJUSTE_INVALIDO");
      }

      if (
        estadoOrigen &&
        estadoDestino &&
        estadoOrigen === estadoDestino
      ) {
        throw new Error("ESTADOS_IGUALES");
      }

      const inventarioActualizado =
        await tx.inventarioGarrafas.update({
          where: { id: "principal" },
          data: {
            llenas: existencias.Llenas,
            vacias: existencias.Vacias,
            observadas: existencias.Observadas,
          },
        });

      const movimiento = await tx.movimientoGarrafas.create({
        data: {
          tipoMovimiento,
          estadoOrigen: estadoOrigen || null,
          estadoDestino: estadoDestino || null,
          cantidad,
          fecha: fechaMovimiento,
          responsable: responsable.trim(),
          referencia: referencia?.trim() || null,
          observaciones: observaciones?.trim() || null,
          activoId: activoId || null,
        },
        include: {
          activo: true,
        },
      });

      return {
        inventario: inventarioActualizado,
        movimiento,
      };
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "EXISTENCIAS_INSUFICIENTES") {
        return NextResponse.json(
          {
            error:
              "No existen suficientes garrafas para realizar este movimiento.",
          },
          { status: 400 }
        );
      }

      if (error.message === "CAMION_INVALIDO") {
        return NextResponse.json(
          { error: "El camión seleccionado no existe o no es válido." },
          { status: 400 }
        );
      }

      if (error.message === "AJUSTE_INVALIDO") {
        return NextResponse.json(
          {
            error:
              "El ajuste debe tener un estado de origen o destino.",
          },
          { status: 400 }
        );
      }

      if (error.message === "ESTADOS_IGUALES") {
        return NextResponse.json(
          {
            error:
              "El estado de origen y destino deben ser diferentes.",
          },
          { status: 400 }
        );
      }
    }

    console.error("Error al registrar movimiento:", error);

    return NextResponse.json(
      { error: "No se pudo registrar el movimiento." },
      { status: 500 }
    );
  }
}
