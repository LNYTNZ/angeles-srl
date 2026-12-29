
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";

function claveIngreso(tipo: string) {
  const claves: Record<string, string> = {
    Venta: "INGRESO_VENTA",
    Servicio: "INGRESO_SERVICIO",
    Préstamo: "PASIVO_PRESTAMO_RECIBIDO",
    Recuperación: "INGRESO_RECUPERACION",
    Otro: "INGRESO_OTRO",
  };

  return claves[tipo] ?? null;
}

async function obtenerCuentaConfigurada(
  tx: Prisma.TransactionClient,
  clave: string,
) {
  const configuracion = await tx.configuracionContable.findUnique({
    where: { clave },
    include: { cuenta: true },
  });

  if (
    !configuracion ||
    !configuracion.activa ||
    !configuracion.cuenta.activa ||
    !configuracion.cuenta.aceptaMovimientos
  ) {
    return null;
  }

  return configuracion.cuenta;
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

async function generarComprobanteIngreso(
  tx: Prisma.TransactionClient,
  ingreso: {
    id: string;
    fecha: Date;
    tipo: string;
    origen: string;
    destino: string;
    monto: Prisma.Decimal;
    cuentaId: string | null;
  },
) {
  const existente = await tx.comprobanteContable.findFirst({
    where: {
      origen: "CajaBancosIngreso",
      referenciaOrigen: ingreso.id,
    },
    select: { id: true },
  });

  if (existente) return;

  const claveHaber = claveIngreso(ingreso.tipo);

  if (!claveHaber) return;

  const cuentaHaber = await obtenerCuentaConfigurada(tx, claveHaber);

  if (!cuentaHaber) return;

  let cuentaDebe;

  if (ingreso.destino === "Cuenta bancaria") {
    if (!ingreso.cuentaId) return;

    const cuentaBancaria = await tx.cuentaBancaria.findUnique({
      where: { id: ingreso.cuentaId },
      select: { cuentaContableId: true },
    });

    if (!cuentaBancaria?.cuentaContableId) return;

    cuentaDebe = await tx.planCuenta.findUnique({
      where: { id: cuentaBancaria.cuentaContableId },
    });
  } else {
    cuentaDebe = await obtenerCuentaConfigurada(tx, "CAJA_PRINCIPAL");
  }

  if (
    !cuentaDebe ||
    !cuentaDebe.activa ||
    !cuentaDebe.aceptaMovimientos
  ) {
    return;
  }

  const monto = new Prisma.Decimal(ingreso.monto);

  const numero = await generarNumero(tx);

  await tx.comprobanteContable.create({
    data: {
      numero,
      fecha: ingreso.fecha,
      tipo: "Ingreso",
      concepto: `Ingreso ${ingreso.tipo}: ${ingreso.origen}`,
      estado: "Contabilizado",
      origen: "CajaBancosIngreso",
      referenciaOrigen: ingreso.id,
      totalDebe: monto,
      totalHaber: monto,
      detalles: {
        create: [
          {
            cuentaId: cuentaDebe.id,
            descripcion: `Entrada de dinero: ${ingreso.origen}`,
            debe: monto,
            haber: new Prisma.Decimal(0),
          },
          {
            cuentaId: cuentaHaber.id,
            descripcion: `Concepto: ${ingreso.tipo}`,
            debe: new Prisma.Decimal(0),
            haber: monto,
          },
        ],
      },
    },
  });
}

export async function GET() {
  try {
    const ingresos = await prisma.ingreso.findMany({
      orderBy: { fecha: "desc" },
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
      })),
    );
  } catch (error) {
    console.error("Error al consultar ingresos:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar los ingresos." },
      { status: 500 },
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
      typeof tipo !== "string" ||
      !tipo.trim() ||
      typeof origen !== "string" ||
      !origen.trim() ||
      typeof destino !== "string" ||
      !destino.trim() ||
      typeof monto !== "number" ||
      !Number.isFinite(monto) ||
      monto <= 0
    ) {
      return NextResponse.json(
        { mensaje: "Los datos del ingreso no son válidos." },
        { status: 400 },
      );
    }

    const esBancario = destino.trim() === "Cuenta bancaria";

    if (
      esBancario &&
      (typeof cuentaId !== "string" || !cuentaId.trim())
    ) {
      return NextResponse.json(
        { mensaje: "Debes seleccionar la cuenta bancaria de destino." },
        { status: 400 },
      );
    }

    if (
      cuentaId !== undefined &&
      cuentaId !== null &&
      (typeof cuentaId !== "string" || !cuentaId.trim())
    ) {
      return NextResponse.json(
        { mensaje: "La cuenta bancaria no es válida." },
        { status: 400 },
      );
    }

    const ingreso = await prisma.$transaction(
      async (tx) => {
        if (esBancario) {
          const cuenta = await tx.cuentaBancaria.findUnique({
            where: { id: cuentaId },
          });

          if (!cuenta || !cuenta.activa) {
            throw new Error("CUENTA_NO_DISPONIBLE");
          }
        }

        const nuevoIngreso = await tx.ingreso.create({
          data: {
            fecha: new Date(fecha),
            tipo: tipo.trim(),
            origen: origen.trim(),
            destino: destino.trim(),
            monto,
            referencia:
              typeof referencia === "string"
                ? referencia.trim() || null
                : null,
            observaciones:
              typeof observaciones === "string"
                ? observaciones.trim() || null
                : null,
            cuentaId: esBancario ? cuentaId : null,
          },
        });

        if (esBancario) {
          await tx.movimientoBancario.create({
            data: {
              cuentaId,
              fecha: new Date(fecha),
              tipo: "Depósito",
              concepto: `Ingreso: ${tipo.trim()} - ${origen.trim()}`,
              monto,
            },
          });
        }

        await generarComprobanteIngreso(tx, nuevoIngreso);

        return nuevoIngreso;
      },
      { isolationLevel: "Serializable" },
    );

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
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "CUENTA_NO_DISPONIBLE") {
      return NextResponse.json(
        { mensaje: "La cuenta bancaria no existe o está inactiva." },
        { status: 400 },
      );
    }

    console.error("Error al registrar ingreso:", error);

    return NextResponse.json(
      { mensaje: "No se pudo registrar el ingreso." },
      { status: 500 },
    );
  }
}
