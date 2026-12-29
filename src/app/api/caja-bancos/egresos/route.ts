
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function claveEgreso(tipo: string) {
  const claves: Record<string, string> = {
    operativo: "EGRESO_OPERATIVO",
    administrativo: "EGRESO_ADMINISTRATIVO",
    logistico: "EGRESO_LOGISTICO",
    personal: "EGRESO_PERSONAL",
    "servicios basicos": "EGRESO_SERVICIOS_BASICOS",
    otro: "EGRESO_OTRO",
  };

  return claves[normalizar(tipo)] ?? null;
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

async function generarComprobanteEgreso(
  tx: Prisma.TransactionClient,
  egreso: {
    id: string;
    fecha: Date;
    tipo: string;
    concepto: string;
    destino: string;
    monto: Prisma.Decimal;
    cuentaId: string | null;
  },
) {
  // Evitar comprobantes duplicados para el mismo egreso.
  const existente = await tx.comprobanteContable.findFirst({
    where: {
      origen: "CajaBancosEgreso",
      referenciaOrigen: egreso.id,
    },
    select: { id: true },
  });

  if (existente) return;

  const claveDebe = claveEgreso(egreso.tipo);

  if (!claveDebe) return;

  const cuentaDebe = await obtenerCuentaConfigurada(tx, claveDebe);

  if (!cuentaDebe) return;

  let cuentaHaber: {
    id: string;
    activa: boolean;
    aceptaMovimientos: boolean;
  } | null = null;

  if (egreso.destino === "Cuenta bancaria") {
    if (!egreso.cuentaId) return;

    const cuentaBancaria = await tx.cuentaBancaria.findUnique({
      where: { id: egreso.cuentaId },
      select: { cuentaContableId: true },
    });

    if (!cuentaBancaria?.cuentaContableId) return;

    cuentaHaber = await tx.planCuenta.findUnique({
      where: { id: cuentaBancaria.cuentaContableId },
      select: {
        id: true,
        activa: true,
        aceptaMovimientos: true,
      },
    });
  } else {
    cuentaHaber = await obtenerCuentaConfigurada(
      tx,
      "CAJA_PRINCIPAL",
    );
  }

  if (
    !cuentaHaber ||
    !cuentaHaber.activa ||
    !cuentaHaber.aceptaMovimientos
  ) {
    return;
  }

  const monto = new Prisma.Decimal(egreso.monto);
  const numero = await generarNumero(tx);

  await tx.comprobanteContable.create({
    data: {
      numero,
      fecha: egreso.fecha,
      tipo: "Egreso",
      concepto: `Egreso ${egreso.tipo}: ${egreso.concepto}`,
      estado: "Contabilizado",
      origen: "CajaBancosEgreso",
      referenciaOrigen: egreso.id,
      totalDebe: monto,
      totalHaber: monto,
      detalles: {
        create: [
          {
            cuentaId: cuentaDebe.id,
            descripcion: `Gasto: ${egreso.concepto}`,
            debe: monto,
            haber: new Prisma.Decimal(0),
          },
          {
            cuentaId: cuentaHaber.id,
            descripcion: `Salida de dinero: ${egreso.destino}`,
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
    const egresos = await prisma.egreso.findMany({
      orderBy: { fecha: "desc" },
    });

    return NextResponse.json(
      egresos.map((egreso) => ({
        id: egreso.id,
        fecha: egreso.fecha.toISOString().slice(0, 10),
        tipo: egreso.tipo,
        concepto: egreso.concepto,
        responsable: egreso.responsable,
        destino: egreso.destino,
        monto: Number(egreso.monto),
        autorizacion: egreso.autorizacion,
        estado: egreso.estado,
        referencia: egreso.referencia ?? "",
        observaciones: egreso.observaciones ?? "",
        cuentaId: egreso.cuentaId,
      })),
    );
  } catch (error) {
    console.error("Error al consultar egresos:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar los egresos." },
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
      concepto,
      responsable,
      destino,
      monto,
      autorizacion,
      referencia,
      observaciones,
      cuentaId,
    } = body;

    if (
      typeof fecha !== "string" ||
      !Number.isFinite(Date.parse(fecha)) ||
      typeof tipo !== "string" ||
      !tipo.trim() ||
      typeof concepto !== "string" ||
      !concepto.trim() ||
      typeof responsable !== "string" ||
      !responsable.trim() ||
      typeof destino !== "string" ||
      !destino.trim() ||
      typeof monto !== "number" ||
      !Number.isFinite(monto) ||
      monto <= 0 ||
      !["Directo", "Requiere autorización"].includes(autorizacion)
    ) {
      return NextResponse.json(
        { mensaje: "Los datos del egreso no son válidos." },
        { status: 400 },
      );
    }

    const esBancario = destino.trim() === "Cuenta bancaria";

    if (
      esBancario &&
      (typeof cuentaId !== "string" || !cuentaId.trim())
    ) {
      return NextResponse.json(
        { mensaje: "Debes seleccionar la cuenta bancaria de origen." },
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

    const estado =
      autorizacion === "Directo" ? "Pagado" : "Pendiente";

    const egreso = await prisma.$transaction(
      async (tx) => {
        if (esBancario) {
          const cuenta = await tx.cuentaBancaria.findUnique({
            where: { id: cuentaId },
          });

          if (!cuenta || !cuenta.activa) {
            throw new Error("CUENTA_NO_DISPONIBLE");
          }

          if (estado === "Pagado") {
            const movimientos = await tx.movimientoBancario.findMany({
              where: { cuentaId },
              select: { tipo: true, monto: true },
            });

            const saldoActual = movimientos.reduce(
              (saldo, movimiento) => {
                const cantidad = Number(movimiento.monto);

                return movimiento.tipo === "Retiro"
                  ? saldo - cantidad
                  : saldo + cantidad;
              },
              Number(cuenta.saldoInicial),
            );

            if (monto > saldoActual) {
              throw new Error("SALDO_INSUFICIENTE");
            }
          }
        }

        const nuevoEgreso = await tx.egreso.create({
          data: {
            fecha: new Date(fecha),
            tipo: tipo.trim(),
            concepto: concepto.trim(),
            responsable: responsable.trim(),
            destino: destino.trim(),
            monto,
            autorizacion,
            estado,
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

        if (esBancario && estado === "Pagado") {
          await tx.movimientoBancario.create({
            data: {
              cuentaId,
              fecha: new Date(fecha),
              tipo: "Retiro",
              concepto: `Egreso: ${concepto.trim()}`,
              monto,
            },
          });
        }

        if (estado === "Pagado") {
          await generarComprobanteEgreso(tx, nuevoEgreso);
        }

        return nuevoEgreso;
      },
      { isolationLevel: "Serializable" },
    );

    return NextResponse.json(
      {
        id: egreso.id,
        fecha: egreso.fecha.toISOString().slice(0, 10),
        tipo: egreso.tipo,
        concepto: egreso.concepto,
        responsable: egreso.responsable,
        destino: egreso.destino,
        monto: Number(egreso.monto),
        autorizacion: egreso.autorizacion,
        estado: egreso.estado,
        referencia: egreso.referencia ?? "",
        observaciones: egreso.observaciones ?? "",
        cuentaId: egreso.cuentaId,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CUENTA_NO_DISPONIBLE") {
        return NextResponse.json(
          { mensaje: "La cuenta bancaria no existe o está inactiva." },
          { status: 400 },
        );
      }

      if (error.message === "SALDO_INSUFICIENTE") {
        return NextResponse.json(
          { mensaje: "El egreso supera el saldo disponible de la cuenta." },
          { status: 400 },
        );
      }
    }

    console.error("Error al registrar egreso:", error);

    return NextResponse.json(
      { mensaje: "No se pudo registrar el egreso." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, accion } = body;

    if (
      typeof id !== "string" ||
      !id.trim() ||
      !["aprobar", "rechazar", "pagar"].includes(accion)
    ) {
      return NextResponse.json(
        { mensaje: "La solicitud no es válida." },
        { status: 400 },
      );
    }

    const resultado = await prisma.$transaction(
      async (tx) => {
        const egreso = await tx.egreso.findUnique({
          where: { id },
        });

        if (!egreso) {
          throw new Error("EGRESO_NO_ENCONTRADO");
        }

        let nuevoEstado: string;

        if (accion === "aprobar") {
          if (egreso.estado !== "Pendiente") {
            throw new Error("ESTADO_NO_VALIDO");
          }

          nuevoEstado = "Aprobado";
        } else if (accion === "rechazar") {
          if (egreso.estado !== "Pendiente") {
            throw new Error("ESTADO_NO_VALIDO");
          }

          nuevoEstado = "Rechazado";
        } else {
          if (egreso.estado !== "Aprobado") {
            throw new Error("ESTADO_NO_VALIDO");
          }

          nuevoEstado = "Pagado";

          if (egreso.destino === "Cuenta bancaria") {
            if (!egreso.cuentaId) {
              throw new Error("CUENTA_NO_ASIGNADA");
            }

            const cuenta = await tx.cuentaBancaria.findUnique({
              where: { id: egreso.cuentaId },
            });

            if (!cuenta || !cuenta.activa) {
              throw new Error("CUENTA_NO_DISPONIBLE");
            }

            const movimientos = await tx.movimientoBancario.findMany({
              where: { cuentaId: egreso.cuentaId },
              select: { tipo: true, monto: true },
            });

            const saldoActual = movimientos.reduce(
              (saldo, movimiento) => {
                const cantidad = Number(movimiento.monto);

                return movimiento.tipo === "Retiro"
                  ? saldo - cantidad
                  : saldo + cantidad;
              },
              Number(cuenta.saldoInicial),
            );

            const monto = Number(egreso.monto);

            if (monto > saldoActual) {
              throw new Error("SALDO_INSUFICIENTE");
            }

            await tx.movimientoBancario.create({
              data: {
                cuentaId: egreso.cuentaId,
                fecha: new Date(),
                tipo: "Retiro",
                concepto: `Egreso: ${egreso.concepto}`,
                monto: egreso.monto,
              },
            });
          }
        }

        const actualizado = await tx.egreso.update({
          where: { id },
          data: { estado: nuevoEstado },
        });

        if (accion === "pagar") {
          await generarComprobanteEgreso(tx, actualizado);
        }

        return {
          id: actualizado.id,
          estado: actualizado.estado,
          monto: Number(actualizado.monto),
        };
      },
      { isolationLevel: "Serializable" },
    );

    return NextResponse.json(resultado);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "EGRESO_NO_ENCONTRADO") {
        return NextResponse.json(
          { mensaje: "No se encontró el egreso." },
          { status: 404 },
        );
      }

      if (error.message === "ESTADO_NO_VALIDO") {
        return NextResponse.json(
          {
            mensaje:
              "La operación no corresponde al estado actual del egreso.",
          },
          { status: 409 },
        );
      }

      if (error.message === "CUENTA_NO_ASIGNADA") {
        return NextResponse.json(
          { mensaje: "El egreso no tiene una cuenta bancaria asignada." },
          { status: 400 },
        );
      }

      if (error.message === "CUENTA_NO_DISPONIBLE") {
        return NextResponse.json(
          { mensaje: "La cuenta bancaria no existe o está inactiva." },
          { status: 400 },
        );
      }

      if (error.message === "SALDO_INSUFICIENTE") {
        return NextResponse.json(
          { mensaje: "El egreso supera el saldo disponible de la cuenta." },
          { status: 400 },
        );
      }
    }

    console.error("Error al actualizar egreso:", error);

    return NextResponse.json(
      { mensaje: "No se pudo actualizar el egreso." },
      { status: 500 },
    );
  }
}
