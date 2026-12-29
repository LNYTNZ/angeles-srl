
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const TIPOS_REGISTRO = [
  "Recepcion",
  "ControlFisico",
  "Ubicacion",
  "Despacho",
];

const ESTADOS_GARRAFAS = ["Llenas", "Vacias", "Observadas"];

function textoValido(
  valor: unknown,
  maximo: number,
  obligatorio = false
): string | null | undefined {
  if (valor === undefined || valor === null || valor === "") {
    return obligatorio ? undefined : null;
  }

  if (typeof valor !== "string") return undefined;

  const texto = valor.trim();

  if (!texto || texto.length > maximo) return undefined;

  return texto;
}

function fechaValida(valor: unknown): Date | null {
  if (typeof valor !== "string" || !valor.trim()) return null;

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) return null;

  return fecha;
}

function cantidadValida(valor: unknown): boolean {
  return (
    typeof valor === "number" &&
    Number.isInteger(valor) &&
    valor >= 0 &&
    valor <= 100000
  );
}

function estadoValido(valor: unknown): boolean {
  return (
    typeof valor === "string" &&
    ESTADOS_GARRAFAS.includes(valor)
  );
}

// CONSULTAR REGISTROS DE ALMACÉN

export async function GET(request: NextRequest) {
  try {
    const parametros = request.nextUrl.searchParams;

    const tipoRegistro = parametros.get("tipoRegistro");
    const busqueda = parametros.get("busqueda")?.trim();

    const registros = await prisma.registroAlmacen.findMany({
      where: {
        ...(tipoRegistro && TIPOS_REGISTRO.includes(tipoRegistro)
          ? { tipoRegistro }
          : {}),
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
                  ubicacion: {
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
        movimiento: true,
      },
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json(registros);
  } catch (error) {
    console.error("Error al consultar registros de almacén:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar los registros de almacén." },
      { status: 500 }
    );
  }
}

// REGISTRAR OPERACIONES DE ALMACÉN

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Los datos enviados no son válidos." },
        { status: 400 }
      );
    }

    const datos = body as Record<string, unknown>;

    const tipoRegistro = datos.tipoRegistro;
    const fecha = fechaValida(datos.fecha);
    const responsable = textoValido(datos.responsable, 120, true);
    const ubicacion = textoValido(datos.ubicacion, 150);
    const referencia = textoValido(datos.referencia, 150);
    const observaciones = textoValido(datos.observaciones, 2000);
    const movimientoId = textoValido(datos.movimientoId, 100);

    if (
      typeof tipoRegistro !== "string" ||
      !TIPOS_REGISTRO.includes(tipoRegistro)
    ) {
      return NextResponse.json(
        { error: "El tipo de registro no es válido." },
        { status: 400 }
      );
    }

    if (!fecha) {
      return NextResponse.json(
        { error: "La fecha del registro no es válida." },
        { status: 400 }
      );
    }

    if (!responsable) {
      return NextResponse.json(
        { error: "Debe indicar un responsable válido." },
        { status: 400 }
      );
    }

    if (
      ubicacion === undefined ||
      referencia === undefined ||
      observaciones === undefined ||
      movimientoId === undefined
    ) {
      return NextResponse.json(
        { error: "Uno o más campos de texto tienen datos inválidos." },
        { status: 400 }
      );
    }

    let cantidad: number | null = null;
    let estadoGarrafas: string | null = null;

    let cantidadLlenas: number | null = null;
    let cantidadVacias: number | null = null;
    let cantidadObservadas: number | null = null;

    // RECEPCIÓN Y DESPACHO

    if (tipoRegistro === "Recepcion" || tipoRegistro === "Despacho") {
      if (
        !cantidadValida(datos.cantidad) ||
        datos.cantidad === 0
      ) {
        return NextResponse.json(
          { error: "Debe indicar una cantidad entera mayor que cero." },
          { status: 400 }
        );
      }

      if (!estadoValido(datos.estadoGarrafas)) {
        return NextResponse.json(
          { error: "Debe seleccionar un estado válido de garrafas." },
          { status: 400 }
        );
      }

      if (!movimientoId) {
        return NextResponse.json(
          {
            error:
              "Debe vincular la recepción o despacho con un movimiento del inventario central.",
          },
          { status: 400 }
        );
      }

      cantidad = datos.cantidad as number;
      estadoGarrafas = datos.estadoGarrafas as string;
    }

    // CONTROL FÍSICO

    if (tipoRegistro === "ControlFisico") {
      cantidadLlenas = datos.cantidadLlenas as number;
      cantidadVacias = datos.cantidadVacias as number;
      cantidadObservadas = datos.cantidadObservadas as number;

      if (
        !cantidadValida(cantidadLlenas) ||
        !cantidadValida(cantidadVacias) ||
        !cantidadValida(cantidadObservadas)
      ) {
        return NextResponse.json(
          {
            error:
              "El control físico requiere cantidades enteras no negativas para los tres estados.",
          },
          { status: 400 }
        );
      }
    }

    // UBICACIONES

    if (tipoRegistro === "Ubicacion" && !ubicacion) {
      return NextResponse.json(
        { error: "Debe indicar la ubicación del almacén." },
        { status: 400 }
      );
    }

    // LOS REGISTROS DE CONTROL Y UBICACIÓN NO SON MOVIMIENTOS DE INVENTARIO

    if (
      tipoRegistro === "ControlFisico" ||
      tipoRegistro === "Ubicacion"
    ) {
      if (movimientoId) {
        return NextResponse.json(
          {
            error:
              "Los controles físicos y las ubicaciones no deben vincularse directamente con movimientos de inventario.",
          },
          { status: 400 }
        );
      }

      if (
        datos.cantidad !== undefined ||
        datos.estadoGarrafas !== undefined
      ) {
        return NextResponse.json(
          {
            error:
              "La cantidad y el estado individual solo corresponden a recepciones y despachos.",
          },
          { status: 400 }
        );
      }
    }

    if (
      tipoRegistro !== "ControlFisico" &&
      (
        datos.cantidadLlenas !== undefined ||
        datos.cantidadVacias !== undefined ||
        datos.cantidadObservadas !== undefined
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Las cantidades por estado solo pueden registrarse en un control físico.",
        },
        { status: 400 }
      );
    }

    const registro = await prisma.$transaction(async (tx) => {
      if (movimientoId) {
        const movimiento = await tx.movimientoGarrafas.findUnique({
          where: { id: movimientoId },
        });

        if (!movimiento) {
          throw new Error("MOVIMIENTO_NO_EXISTE");
        }

        const registroExistente = await tx.registroAlmacen.findUnique({
          where: { movimientoId },
        });

        if (registroExistente) {
          throw new Error("MOVIMIENTO_YA_VINCULADO");
        }

        // VALIDAR QUE EL MOVIMIENTO CORRESPONDA A LA OPERACIÓN FÍSICA

        const esRecepcion = tipoRegistro === "Recepcion";

        const tiposPermitidos = esRecepcion
          ? ["Abastecimiento", "Devolucion", "Ingreso"]
          : ["Intercambio", "Venta", "Salida"];

        if (!tiposPermitidos.includes(movimiento.tipoMovimiento)) {
          throw new Error("TIPO_MOVIMIENTO_INCOMPATIBLE");
        }

        if (movimiento.cantidad !== cantidad) {
          throw new Error("CANTIDAD_MOVIMIENTO_INCORRECTA");
        }

        const estadoMovimiento = esRecepcion
          ? movimiento.estadoDestino
          : movimiento.estadoOrigen;

        if (estadoMovimiento !== estadoGarrafas) {
          throw new Error("ESTADO_MOVIMIENTO_INCORRECTO");
        }
      }

      return tx.registroAlmacen.create({
        data: {
          tipoRegistro,
          fecha,
          responsable,
          ubicacion,
          referencia,
          observaciones,
          cantidad,
          estadoGarrafas,
          cantidadLlenas,
          cantidadVacias,
          cantidadObservadas,
          movimientoId,
        },
        include: {
          movimiento: true,
        },
      });
    });

    return NextResponse.json(registro, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      const errores: Record<string, string> = {
        MOVIMIENTO_NO_EXISTE:
          "El movimiento de inventario indicado no existe.",

        MOVIMIENTO_YA_VINCULADO:
          "Este movimiento ya está vinculado a un registro de almacén.",

        TIPO_MOVIMIENTO_INCOMPATIBLE:
          "El tipo de movimiento de inventario no corresponde a esta operación de almacén.",

        CANTIDAD_MOVIMIENTO_INCORRECTA:
          "La cantidad registrada no coincide con la cantidad del movimiento de inventario.",

        ESTADO_MOVIMIENTO_INCORRECTO:
          "El estado de las garrafas no coincide con el movimiento de inventario.",
      };

      if (errores[error.message]) {
        return NextResponse.json(
          { error: errores[error.message] },
          { status: 400 }
        );
      }
    }

    console.error("Error al registrar operación de almacén:", error);

    return NextResponse.json(
      { error: "No se pudo registrar la operación de almacén." },
      { status: 500 }
    );
  }
}
