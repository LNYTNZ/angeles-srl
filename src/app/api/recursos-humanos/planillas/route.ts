
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const ESTADOS_VALIDOS = ["Pendiente", "Pagada"];

function enteroValido(valor: unknown, minimo: number, maximo: number) {
  return (
    typeof valor === "number" &&
    Number.isInteger(valor) &&
    valor >= minimo &&
    valor <= maximo
  );
}

function montoEnCentavos(valor: unknown): number | null {
  if (typeof valor !== "string" && typeof valor !== "number") {
    return null;
  }

  const texto = String(valor).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    return null;
  }

  const partes = texto.split(".");
  const enteros = Number(partes[0]);
  const decimales = Number((partes[1] || "").padEnd(2, "0"));

  const resultado = enteros * 100 + decimales;

  if (!Number.isSafeInteger(resultado)) {
    return null;
  }

  return resultado;
}

function formatoMonto(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

function formatoDecimal(valor: { toString(): string }): string {
  const centavos = montoEnCentavos(valor.toString());

  return centavos === null ? "0.00" : formatoMonto(centavos);
}

function formatoPlanilla(planilla: {
  id: string;
  empleadoId: string;
  mes: number;
  anio: number;
  salarioBasico: { toString(): string };
  bonos: { toString(): string };
  descuentos: { toString(): string };
  liquidoPagable: { toString(): string };
  estado: string;
  fechaPago: Date | null;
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
    ...planilla,
    salarioBasico: formatoDecimal(planilla.salarioBasico),
    bonos: formatoDecimal(planilla.bonos),
    descuentos: formatoDecimal(planilla.descuentos),
    liquidoPagable: formatoDecimal(planilla.liquidoPagable),
    fechaPago: planilla.fechaPago
      ? planilla.fechaPago.toISOString()
      : null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const parametros = request.nextUrl.searchParams;

    const mesTexto = parametros.get("mes");
    const anioTexto = parametros.get("anio");
    const empleadoId = parametros.get("empleadoId");
    const estado = parametros.get("estado");

    const where: {
      mes?: number;
      anio?: number;
      empleadoId?: string;
      estado?: string;
    } = {};

    if (mesTexto !== null) {
      const mes = Number(mesTexto);

      if (!enteroValido(mes, 1, 12)) {
        return NextResponse.json(
          { error: "El mes debe estar entre 1 y 12." },
          { status: 400 }
        );
      }

      where.mes = mes;
    }

    if (anioTexto !== null) {
      const anio = Number(anioTexto);

      if (!enteroValido(anio, 2000, 2100)) {
        return NextResponse.json(
          { error: "El año no es válido." },
          { status: 400 }
        );
      }

      where.anio = anio;
    }

    if (empleadoId) {
      where.empleadoId = empleadoId;
    }

    if (estado) {
      if (!ESTADOS_VALIDOS.includes(estado)) {
        return NextResponse.json(
          { error: "El estado de la planilla no es válido." },
          { status: 400 }
        );
      }

      where.estado = estado;
    }

    const planillas = await prisma.planilla.findMany({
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
        { anio: "desc" },
        { mes: "desc" },
        { empleado: { apellidos: "asc" } },
      ],
    });

    return NextResponse.json(planillas.map(formatoPlanilla));
  } catch (error) {
    console.error("Error al consultar planillas:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar las planillas." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const empleadoId =
      typeof body.empleadoId === "string"
        ? body.empleadoId.trim()
        : "";

    const mes = Number(body.mes);
    const anio = Number(body.anio);

    if (
      !empleadoId ||
      !enteroValido(mes, 1, 12) ||
      !enteroValido(anio, 2000, 2100)
    ) {
      return NextResponse.json(
        { error: "Selecciona un empleado y un mes y año válidos." },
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

    if (empleado.salarioBasico === null) {
      return NextResponse.json(
        { error: "El empleado no tiene un salario básico registrado." },
        { status: 400 }
      );
    }

    const salario = montoEnCentavos(empleado.salarioBasico.toString());
    const bonos = montoEnCentavos(body.bonos ?? "0");
    const descuentos = montoEnCentavos(body.descuentos ?? "0");

    if (salario === null || bonos === null || descuentos === null) {
      return NextResponse.json(
        { error: "Los montos deben ser números positivos con máximo dos decimales." },
        { status: 400 }
      );
    }

    const liquido = salario + bonos - descuentos;

    if (liquido < 0) {
      return NextResponse.json(
        { error: "Los descuentos no pueden superar el salario más los bonos." },
        { status: 400 }
      );
    }

    const observaciones =
      typeof body.observaciones === "string"
        ? body.observaciones.trim() || null
        : null;

    const planilla = await prisma.planilla.create({
      data: {
        empleadoId,
        mes,
        anio,
        salarioBasico: formatoMonto(salario),
        bonos: formatoMonto(bonos),
        descuentos: formatoMonto(descuentos),
        liquidoPagable: formatoMonto(liquido),
        estado: "Pendiente",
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

    return NextResponse.json(formatoPlanilla(planilla), {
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
        { error: "Ya existe una planilla para este empleado en ese mes y año." },
        { status: 409 }
      );
    }

    console.error("Error al registrar planilla:", error);

    return NextResponse.json(
      { error: "No se pudo registrar la planilla." },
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
        { error: "Falta el identificador de la planilla." },
        { status: 400 }
      );
    }

    const existente = await prisma.planilla.findUnique({
      where: { id },
    });

    if (!existente) {
      return NextResponse.json(
        { error: "No se encontró la planilla." },
        { status: 404 }
      );
    }

    if (existente.estado === "Pagada") {
      return NextResponse.json(
        { error: "No se puede modificar una planilla que ya fue pagada." },
        { status: 400 }
      );
    }

    if (
      body.estado !== undefined &&
      !ESTADOS_VALIDOS.includes(body.estado)
    ) {
      return NextResponse.json(
        { error: "El estado de la planilla no es válido." },
        { status: 400 }
      );
    }

    const bonosActuales = montoEnCentavos(existente.bonos.toString());
    const descuentosActuales = montoEnCentavos(
      existente.descuentos.toString()
    );
    const salario = montoEnCentavos(existente.salarioBasico.toString());

    if (
      bonosActuales === null ||
      descuentosActuales === null ||
      salario === null
    ) {
      return NextResponse.json(
        { error: "No se pudieron interpretar los montos de la planilla." },
        { status: 400 }
      );
    }

    const bonos =
      body.bonos !== undefined
        ? montoEnCentavos(body.bonos)
        : bonosActuales;

    const descuentos =
      body.descuentos !== undefined
        ? montoEnCentavos(body.descuentos)
        : descuentosActuales;

    if (bonos === null || descuentos === null) {
      return NextResponse.json(
        { error: "Los bonos y descuentos deben ser montos positivos válidos." },
        { status: 400 }
      );
    }

    const liquido = salario + bonos - descuentos;

    if (liquido < 0) {
      return NextResponse.json(
        { error: "Los descuentos no pueden superar el salario más los bonos." },
        { status: 400 }
      );
    }

    const data: {
      bonos?: string;
      descuentos?: string;
      liquidoPagable?: string;
      observaciones?: string | null;
      estado?: string;
      fechaPago?: Date;
    } = {};

    if (body.bonos !== undefined) {
      data.bonos = formatoMonto(bonos);
    }

    if (body.descuentos !== undefined) {
      data.descuentos = formatoMonto(descuentos);
    }

    if (body.bonos !== undefined || body.descuentos !== undefined) {
      data.liquidoPagable = formatoMonto(liquido);
    }

    if (body.observaciones !== undefined) {
      data.observaciones =
        typeof body.observaciones === "string"
          ? body.observaciones.trim() || null
          : null;
    }

    if (body.estado === "Pagada") {
      data.estado = "Pagada";
      data.fechaPago = new Date();
    }

    const planilla = await prisma.planilla.update({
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

    return NextResponse.json(formatoPlanilla(planilla));
  } catch (error) {
    console.error("Error al actualizar planilla:", error);

    return NextResponse.json(
      { error: "No se pudo actualizar la planilla." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Falta el identificador de la planilla." },
        { status: 400 }
      );
    }

    const existente = await prisma.planilla.findUnique({
      where: { id },
    });

    if (!existente) {
      return NextResponse.json(
        { error: "No se encontró la planilla." },
        { status: 404 }
      );
    }

    if (existente.estado === "Pagada" || existente.fechaPago !== null) {
      return NextResponse.json(
        {
          error:
            "No se puede eliminar una planilla pagada. Se debe conservar el historial financiero.",
        },
        { status: 400 }
      );
    }

    await prisma.planilla.delete({
      where: { id },
    });

    return NextResponse.json({
      mensaje: "Planilla eliminada correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar planilla:", error);

    return NextResponse.json(
      { error: "No se pudo eliminar la planilla." },
      { status: 500 }
    );
  }
}
