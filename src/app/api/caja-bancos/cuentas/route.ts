
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

function respuestaCuenta(cuenta: {
  id: string;
  banco: string;
  tipoCuenta: string;
  titular: string;
  moneda: string;
  saldoInicial: unknown;
  alias: string | null;
  activa: boolean;
  cuentaContableId: string | null;
}) {
  return {
    id: cuenta.id,
    banco: cuenta.banco,
    tipo: cuenta.tipoCuenta,
    titular: cuenta.titular,
    moneda: cuenta.moneda,
    saldoInicial: Number(cuenta.saldoInicial),
    nombre: cuenta.alias ?? "",
    activa: cuenta.activa,
    estado: cuenta.activa ? "Activa" : "Inactiva",
    cuentaContableId: cuenta.cuentaContableId,
  };
}

async function validarCuentaContable(cuentaContableId: string) {
  const cuenta = await prisma.planCuenta.findUnique({
    where: { id: cuentaContableId },
  });

  if (
    !cuenta ||
    !cuenta.activa ||
    !cuenta.aceptaMovimientos ||
    cuenta.tipo !== "Activo"
  ) {
    return false;
  }

  return true;
}

function esErrorDuplicado(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function GET() {
  try {
    const cuentas = await prisma.cuentaBancaria.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(cuentas.map(respuestaCuenta));
  } catch (error) {
    console.error("Error al consultar cuentas:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar las cuentas bancarias." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      banco,
      tipo,
      titular,
      moneda,
      saldoInicial,
      nombre,
      cuentaContableId,
    } = body;

    if (
      typeof banco !== "string" || !banco.trim() ||
      typeof tipo !== "string" || !tipo.trim() ||
      typeof titular !== "string" || !titular.trim() ||
      typeof saldoInicial !== "number" ||
      !Number.isFinite(saldoInicial) ||
      saldoInicial < 0
    ) {
      return NextResponse.json(
        { mensaje: "Los datos de la cuenta no son válidos." },
        { status: 400 }
      );
    }

    let cuentaContable: string | null = null;

    if (
      cuentaContableId !== undefined &&
      cuentaContableId !== null &&
      cuentaContableId !== ""
    ) {
      if (typeof cuentaContableId !== "string") {
        return NextResponse.json(
          { mensaje: "La cuenta contable seleccionada no es válida." },
          { status: 400 }
        );
      }

      const valida = await validarCuentaContable(cuentaContableId);

      if (!valida) {
        return NextResponse.json(
          {
            mensaje:
              "La cuenta contable debe existir, estar activa, aceptar movimientos y ser de tipo Activo.",
          },
          { status: 400 }
        );
      }

      cuentaContable = cuentaContableId;
    }

    const cuenta = await prisma.cuentaBancaria.create({
      data: {
        banco: banco.trim(),
        tipoCuenta: tipo.trim(),
        titular: titular.trim(),
        moneda:
          typeof moneda === "string" && moneda.trim()
            ? moneda.trim()
            : "BOB",
        saldoInicial,
        alias:
          typeof nombre === "string" ? nombre.trim() || null : null,
        activa: true,
        cuentaContableId: cuentaContable,
      },
    });

    return NextResponse.json(respuestaCuenta(cuenta), {
      status: 201,
    });
  } catch (error) {
    console.error("Error al registrar cuenta:", error);

    if (esErrorDuplicado(error)) {
      return NextResponse.json(
        {
          mensaje:
            "La cuenta contable seleccionada ya está vinculada a otra cuenta bancaria.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { mensaje: "No se pudo registrar la cuenta bancaria." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, activa, cuentaContableId } = body;

    if (typeof id !== "string" || !id.trim()) {
      return NextResponse.json(
        { mensaje: "El identificador de la cuenta no es válido." },
        { status: 400 }
      );
    }

    if (
      activa !== undefined &&
      typeof activa !== "boolean"
    ) {
      return NextResponse.json(
        { mensaje: "El estado debe ser verdadero o falso." },
        { status: 400 }
      );
    }

    const cuentaExistente = await prisma.cuentaBancaria.findUnique({
      where: { id },
    });

    if (!cuentaExistente) {
      return NextResponse.json(
        { mensaje: "No se encontró la cuenta bancaria." },
        { status: 404 }
      );
    }

    const data: {
      activa?: boolean;
      cuentaContableId?: string | null;
    } = {};

    if (activa !== undefined) {
      data.activa = activa;
    }

    if (cuentaContableId !== undefined) {
      if (
        cuentaContableId === null ||
        cuentaContableId === ""
      ) {
        data.cuentaContableId = null;
      } else {
        if (typeof cuentaContableId !== "string") {
          return NextResponse.json(
            { mensaje: "La cuenta contable seleccionada no es válida." },
            { status: 400 }
          );
        }

        const valida = await validarCuentaContable(cuentaContableId);

        if (!valida) {
          return NextResponse.json(
            {
              mensaje:
                "La cuenta contable debe existir, estar activa, aceptar movimientos y ser de tipo Activo.",
            },
            { status: 400 }
          );
        }

        data.cuentaContableId = cuentaContableId;
      }
    }

    const cuenta = await prisma.cuentaBancaria.update({
      where: { id },
      data,
    });

    return NextResponse.json(respuestaCuenta(cuenta));
  } catch (error) {
    console.error("Error al actualizar cuenta:", error);

    if (esErrorDuplicado(error)) {
      return NextResponse.json(
        {
          mensaje:
            "La cuenta contable seleccionada ya está vinculada a otra cuenta bancaria.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { mensaje: "No se pudo actualizar la cuenta bancaria." },
      { status: 500 }
    );
  }
}
