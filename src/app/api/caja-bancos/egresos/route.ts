
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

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
      }))
    );
  } catch (error) {
    console.error("Error al consultar egresos:", error);

    return NextResponse.json(
      { mensaje: "No se pudieron consultar los egresos." },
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
      typeof tipo !== "string" || !tipo.trim() ||
      typeof concepto !== "string" || !concepto.trim() ||
      typeof responsable !== "string" || !responsable.trim() ||
      typeof destino !== "string" || !destino.trim() ||
      typeof monto !== "number" ||
      !Number.isFinite(monto) ||
      monto <= 0 ||
      !["Directo", "Requiere autorización"].includes(autorizacion)
    ) {
      return NextResponse.json(
        { mensaje: "Los datos del egreso no son válidos." },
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

    const estado =
      autorizacion === "Directo" ? "Pagado" : "Pendiente";

    const egreso = await prisma.egreso.create({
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
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al registrar egreso:", error);

    return NextResponse.json(
      { mensaje: "No se pudo registrar el egreso." },
      { status: 500 }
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
        { status: 400 }
      );
    }

    const egreso = await prisma.egreso.findUnique({
      where: { id },
    });

    if (!egreso) {
      return NextResponse.json(
        { mensaje: "No se encontró el egreso." },
        { status: 404 }
      );
    }

    let nuevoEstado: string;

    if (accion === "aprobar") {
      if (egreso.estado !== "Pendiente") {
        return NextResponse.json(
          { mensaje: "Solo se pueden aprobar egresos pendientes." },
          { status: 409 }
        );
      }

      nuevoEstado = "Aprobado";
    } else if (accion === "rechazar") {
      if (egreso.estado !== "Pendiente") {
        return NextResponse.json(
          { mensaje: "Solo se pueden rechazar egresos pendientes." },
          { status: 409 }
        );
      }

      nuevoEstado = "Rechazado";
    } else {
      if (egreso.estado !== "Aprobado") {
        return NextResponse.json(
          { mensaje: "Solo se pueden pagar egresos aprobados." },
          { status: 409 }
        );
      }

      nuevoEstado = "Pagado";
    }

    const actualizado = await prisma.egreso.update({
      where: { id },
      data: { estado: nuevoEstado },
    });

    return NextResponse.json({
      id: actualizado.id,
      estado: actualizado.estado,
      monto: Number(actualizado.monto),
    });
  } catch (error) {
    console.error("Error al actualizar egreso:", error);

    return NextResponse.json(
      { mensaje: "No se pudo actualizar el egreso." },
      { status: 500 }
    );
  }
}
