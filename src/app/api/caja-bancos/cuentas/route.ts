
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const cuentas = await prisma.cuentaBancaria.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      cuentas.map((cuenta) => ({
        id: cuenta.id,
        banco: cuenta.banco,
        tipo: cuenta.tipoCuenta,
        titular: cuenta.titular,
        moneda: cuenta.moneda,
        saldoInicial: Number(cuenta.saldoInicial),
        nombre: cuenta.alias ?? "",
        activa: cuenta.activa,
        estado: cuenta.activa ? "Activa" : "Inactiva",
      }))
    );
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

    const cuenta = await prisma.cuentaBancaria.create({
      data: {
        banco: banco.trim(),
        tipoCuenta: tipo.trim(),
        titular: titular.trim(),
        moneda: typeof moneda === "string" && moneda.trim()
          ? moneda.trim()
          : "BOB",
        saldoInicial,
        alias: typeof nombre === "string" ? nombre.trim() || null : null,
        activa: true,
      },
    });

    return NextResponse.json(
      {
        id: cuenta.id,
        banco: cuenta.banco,
        tipo: cuenta.tipoCuenta,
        titular: cuenta.titular,
        moneda: cuenta.moneda,
        saldoInicial: Number(cuenta.saldoInicial),
        nombre: cuenta.alias ?? "",
        activa: cuenta.activa,
        estado: cuenta.activa ? "Activa" : "Inactiva",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al registrar cuenta:", error);
    return NextResponse.json(
      { mensaje: "No se pudo registrar la cuenta bancaria." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, activa } = body;

    if (
      typeof id !== "string" ||
      !id.trim() ||
      typeof activa !== "boolean"
    ) {
      return NextResponse.json(
        { mensaje: "Los datos de actualización no son válidos." },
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

    const cuenta = await prisma.cuentaBancaria.update({
      where: { id },
      data: { activa },
    });

    return NextResponse.json({
      id: cuenta.id,
      banco: cuenta.banco,
      tipo: cuenta.tipoCuenta,
      titular: cuenta.titular,
      moneda: cuenta.moneda,
      saldoInicial: Number(cuenta.saldoInicial),
      nombre: cuenta.alias ?? "",
      activa: cuenta.activa,
      estado: cuenta.activa ? "Activa" : "Inactiva",
    });
  } catch (error) {
    console.error("Error al actualizar cuenta:", error);

    return NextResponse.json(
      { mensaje: "No se pudo actualizar la cuenta bancaria." },
      { status: 500 }
    );
  }
}
