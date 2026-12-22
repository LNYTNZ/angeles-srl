
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const arqueos = await prisma.arqueoCaja.findMany({
      orderBy: { fechaApertura: "desc" },
    });

    return NextResponse.json(
      arqueos.map((arqueo) => ({
        id: arqueo.id,
        caja: arqueo.caja,
        fechaApertura: arqueo.fechaApertura.toISOString(),
        responsableApertura: arqueo.responsableApertura,
        fechaCierre: arqueo.fechaCierre?.toISOString() ?? null,
        responsableCierre: arqueo.responsableCierre,
        saldoInicial: Number(arqueo.saldoInicial),
        saldoEsperado:
          arqueo.saldoEsperado === null
            ? null
            : Number(arqueo.saldoEsperado),
        dineroContado:
          arqueo.dineroContado === null
            ? null
            : Number(arqueo.dineroContado),
        diferencia:
          arqueo.diferencia === null
            ? null
            : Number(arqueo.diferencia),
        estado: arqueo.estado,
      }))
    );
  } catch (error) {
    console.error("Error al consultar arqueos:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar los arqueos." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { caja, responsableApertura, saldoInicial } = body;

    if (
      typeof caja !== "string" || !caja.trim() ||
      typeof responsableApertura !== "string" ||
      !responsableApertura.trim() ||
      typeof saldoInicial !== "number" ||
      !Number.isFinite(saldoInicial) ||
      saldoInicial < 0
    ) {
      return NextResponse.json(
        { mensaje: "Los datos de apertura no son válidos." },
        { status: 400 }
      );
    }

    const arqueoAbierto = await prisma.arqueoCaja.findFirst({
      where: {
        caja: caja.trim(),
        estado: "Abierto",
      },
    });

    if (arqueoAbierto) {
      return NextResponse.json(
        { mensaje: "Esta caja ya tiene un arqueo abierto." },
        { status: 409 }
      );
    }

    const arqueo = await prisma.arqueoCaja.create({
      data: {
        caja: caja.trim(),
        responsableApertura: responsableApertura.trim(),
        saldoInicial,
        estado: "Abierto",
      },
    });

    return NextResponse.json(
      {
        id: arqueo.id,
        caja: arqueo.caja,
        fechaApertura: arqueo.fechaApertura.toISOString(),
        responsableApertura: arqueo.responsableApertura,
        saldoInicial: Number(arqueo.saldoInicial),
        estado: arqueo.estado,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al abrir caja:", error);

    return NextResponse.json(
      { mensaje: "No se pudo abrir la caja." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    const { id, responsableCierre, dineroContado } = body;

    if (
      typeof id !== "string" || !id.trim() ||
      typeof responsableCierre !== "string" ||
      !responsableCierre.trim() ||
      typeof dineroContado !== "number" ||
      !Number.isFinite(dineroContado) ||
      dineroContado < 0
    ) {
      return NextResponse.json(
        { mensaje: "Los datos de cierre no son válidos." },
        { status: 400 }
      );
    }

    const arqueo = await prisma.arqueoCaja.findUnique({
      where: { id },
    });

    if (!arqueo) {
      return NextResponse.json(
        { mensaje: "No se encontró el arqueo solicitado." },
        { status: 404 }
      );
    }

    if (arqueo.estado !== "Abierto") {
      return NextResponse.json(
        { mensaje: "Este arqueo ya está cerrado." },
        { status: 409 }
      );
    }

    const fechaCierre = new Date();

    const ingresos = await prisma.ingreso.aggregate({
      where: {
        destino: arqueo.caja,
        fecha: {
          gte: arqueo.fechaApertura,
          lte: fechaCierre,
        },
      },
      _sum: { monto: true },
    });

    const egresos = await prisma.egreso.aggregate({
      where: {
        destino: arqueo.caja,
        estado: "Pagado",
        fecha: {
          gte: arqueo.fechaApertura,
          lte: fechaCierre,
        },
      },
      _sum: { monto: true },
    });

    const totalIngresos = Number(ingresos._sum.monto ?? 0);
    const totalEgresos = Number(egresos._sum.monto ?? 0);

    const saldoEsperado =
      Number(arqueo.saldoInicial) +
      totalIngresos -
      totalEgresos;

    const diferencia = dineroContado - saldoEsperado;

    const cierre = await prisma.arqueoCaja.update({
      where: { id },
      data: {
        fechaCierre,
        responsableCierre: responsableCierre.trim(),
        saldoEsperado,
        dineroContado,
        diferencia,
        estado: "Cerrado",
      },
    });

    return NextResponse.json({
      id: cierre.id,
      caja: cierre.caja,
      fechaApertura: cierre.fechaApertura.toISOString(),
      fechaCierre: cierre.fechaCierre?.toISOString(),
      responsableApertura: cierre.responsableApertura,
      responsableCierre: cierre.responsableCierre,
      saldoInicial: Number(cierre.saldoInicial),
      saldoEsperado: Number(cierre.saldoEsperado),
      dineroContado: Number(cierre.dineroContado),
      diferencia: Number(cierre.diferencia),
      estado: cierre.estado,
    });
  } catch (error) {
    console.error("Error al cerrar caja:", error);

    return NextResponse.json(
      { mensaje: "No se pudo cerrar la caja." },
      { status: 500 }
    );
  }
}
