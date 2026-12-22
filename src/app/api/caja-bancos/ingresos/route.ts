
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const ingresos = await prisma.ingreso.findMany({
      orderBy: { fecha: "desc" },
      include: { cuenta: true },
    });

    return NextResponse.json(
      ingresos.map((ingreso) => ({
        id: ingreso.id,
        fecha: ingreso.fecha.toISOString().slice(0, 10),
        tipo: ingreso.tipo,
        origen: ingreso.origen,
        destino: ingreso.destino,
        monto: Number(ingreso.monto),
        referencia: ingreso.referencia ?? "",
        observaciones: ingreso.observaciones ?? "",
        cuentaId: ingreso.cuentaId,
      }))
    );
  } catch (error) {
    console.error("Error al consultar ingresos:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar los ingresos." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      fecha,
      tipo,
      origen,
      destino,
      monto,
      referencia,
      observaciones,
      cuentaId,
    } = body;

    if (
      typeof fecha !== "string" ||
      !Number.isFinite(Date.parse(fecha)) ||
      typeof tipo !== "string" || !tipo.trim() ||
      typeof origen !== "string" || !origen.trim() ||
      typeof destino !== "string" || !destino.trim() ||
      typeof monto !== "number" ||
      !Number.isFinite(monto) ||
      monto <= 0
    ) {
      return NextResponse.json(
        { mensaje: "Los datos del ingreso no son válidos." },
        { status: 400 }
      );
    }

    if (cuentaId !== undefined && cuentaId !== null) {
      if (typeof cuentaId !== "string" || !cuentaId.trim()) {
        return NextResponse.json(
          { mensaje: "La cuenta bancaria no es válida." },
          { status: 400 }
        );
      }

      const cuenta = await prisma.cuentaBancaria.findUnique({
        where: { id: cuentaId },
      });

      if (!cuenta || !cuenta.activa) {
        return NextResponse.json(
          { mensaje: "La cuenta bancaria no existe o está inactiva." },
          { status: 400 }
        );
      }
    }

    const ingreso = await prisma.ingreso.create({
      data: {
        fecha: new Date(fecha),
        tipo: tipo.trim(),
        origen: origen.trim(),
        destino: destino.trim(),
        monto,
        referencia:
          typeof referencia === "string" ? referencia.trim() || null : null,
        observaciones:
          typeof observaciones === "string"
            ? observaciones.trim() || null
            : null,
        cuentaId: cuentaId ?? null,
      },
    });

    return NextResponse.json(
      {
        id: ingreso.id,
        fecha: ingreso.fecha.toISOString().slice(0, 10),
        tipo: ingreso.tipo,
        origen: ingreso.origen,
        destino: ingreso.destino,
        monto: Number(ingreso.monto),
        referencia: ingreso.referencia ?? "",
        observaciones: ingreso.observaciones ?? "",
        cuentaId: ingreso.cuentaId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al registrar ingreso:", error);

    return NextResponse.json(
      { mensaje: "No se pudo registrar el ingreso." },
      { status: 500 }
    );
  }
}
