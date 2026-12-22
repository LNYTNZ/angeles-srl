
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const movimientos = await prisma.movimientoBancario.findMany({
      orderBy: { fecha: "desc" },
      include: { cuenta: true },
    });

    return NextResponse.json(
      movimientos.map((movimiento) => ({
        id: movimiento.id,
        cuentaId: movimiento.cuentaId,
        cuenta: movimiento.cuenta.alias || movimiento.cuenta.banco,
        banco: movimiento.cuenta.banco,
        fecha: movimiento.fecha.toISOString().slice(0, 10),
        tipo: movimiento.tipo,
        concepto: movimiento.concepto,
        monto: Number(movimiento.monto),
      }))
    );
  } catch (error) {
    console.error("Error al consultar movimientos bancarios:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar los movimientos bancarios." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { cuentaId, fecha, tipo, concepto, monto } = body;

    if (
      typeof cuentaId !== "string" || !cuentaId.trim() ||
      typeof fecha !== "string" ||
      !Number.isFinite(Date.parse(fecha)) ||
      !["Depósito", "Retiro"].includes(tipo) ||
      typeof concepto !== "string" || !concepto.trim() ||
      typeof monto !== "number" ||
      !Number.isFinite(monto) ||
      monto <= 0
    ) {
      return NextResponse.json(
        { mensaje: "Los datos del movimiento no son válidos." },
        { status: 400 }
      );
    }

    const resultado = await prisma.$transaction(
      async (tx) => {
        const cuenta = await tx.cuentaBancaria.findUnique({
          where: { id: cuentaId },
        });

        if (!cuenta || !cuenta.activa) {
          throw new Error("CUENTA_NO_DISPONIBLE");
        }

        const movimientos = await tx.movimientoBancario.findMany({
          where: { cuentaId },
          select: { tipo: true, monto: true },
        });

        const saldoActual = movimientos.reduce((saldo, movimiento) => {
          const cantidad = Number(movimiento.monto);

          return movimiento.tipo === "Retiro"
            ? saldo - cantidad
            : saldo + cantidad;
        }, Number(cuenta.saldoInicial));

        if (tipo === "Retiro" && monto > saldoActual) {
          throw new Error("SALDO_INSUFICIENTE");
        }

        const movimiento = await tx.movimientoBancario.create({
          data: {
            cuentaId,
            fecha: new Date(fecha),
            tipo,
            concepto: concepto.trim(),
            monto,
          },
        });

        const nuevoSaldo =
          tipo === "Retiro"
            ? saldoActual - monto
            : saldoActual + monto;

        return {
          movimiento,
          cuenta,
          nuevoSaldo,
        };
      },
      { isolationLevel: "Serializable" }
    );

    return NextResponse.json(
      {
        id: resultado.movimiento.id,
        cuentaId: resultado.movimiento.cuentaId,
        cuenta:
          resultado.cuenta.alias || resultado.cuenta.banco,
        banco: resultado.cuenta.banco,
        fecha: resultado.movimiento.fecha.toISOString().slice(0, 10),
        tipo: resultado.movimiento.tipo,
        concepto: resultado.movimiento.concepto,
        monto: Number(resultado.movimiento.monto),
        saldoActual: resultado.nuevoSaldo,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CUENTA_NO_DISPONIBLE") {
        return NextResponse.json(
          { mensaje: "La cuenta no existe o está inactiva." },
          { status: 400 }
        );
      }

      if (error.message === "SALDO_INSUFICIENTE") {
        return NextResponse.json(
          { mensaje: "El retiro supera el saldo disponible." },
          { status: 400 }
        );
      }
    }

    console.error("Error al registrar movimiento bancario:", error);

    return NextResponse.json(
      { mensaje: "No se pudo registrar el movimiento bancario." },
      { status: 500 }
    );
  }
}
