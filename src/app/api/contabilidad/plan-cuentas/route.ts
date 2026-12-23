
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const tiposValidos = [
  "Activo",
  "Pasivo",
  "Patrimonio",
  "Ingreso",
  "Gasto",
];

export async function GET() {
  try {
    const cuentas = await prisma.planCuenta.findMany({
      orderBy: { codigo: "asc" },
      include: {
        cuentaPadre: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
          },
        },
        subcuentas: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
          },
        },
      },
    });

    return NextResponse.json(
      cuentas.map((cuenta) => ({
        id: cuenta.id,
        codigo: cuenta.codigo,
        nombre: cuenta.nombre,
        tipo: cuenta.tipo,
        nivel: cuenta.nivel,
        descripcion: cuenta.descripcion ?? "",
        aceptaMovimientos: cuenta.aceptaMovimientos,
        activa: cuenta.activa,
        cuentaPadreId: cuenta.cuentaPadreId,
        cuentaPadre: cuenta.cuentaPadre,
        cantidadSubcuentas: cuenta.subcuentas.length,
      }))
    );
  } catch (error) {
    console.error("Error al consultar el plan de cuentas:", error);
    return NextResponse.json(
      { mensaje: "No se pudo consultar el plan de cuentas." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      codigo,
      nombre,
      tipo,
      descripcion,
      cuentaPadreId,
      aceptaMovimientos,
    } = body;

    if (
      typeof codigo !== "string" ||
      !codigo.trim() ||
      typeof nombre !== "string" ||
      !nombre.trim() ||
      typeof tipo !== "string" ||
      !tiposValidos.includes(tipo)
    ) {
      return NextResponse.json(
        { mensaje: "Código, nombre y tipo de cuenta son obligatorios." },
        { status: 400 }
      );
    }

    const codigoExistente = await prisma.planCuenta.findUnique({
      where: { codigo: codigo.trim() },
    });

    if (codigoExistente) {
      return NextResponse.json(
        { mensaje: "Ya existe una cuenta con ese código." },
        { status: 409 }
      );
    }

    let nivel = 1;

    if (cuentaPadreId) {
      const padre = await prisma.planCuenta.findUnique({
        where: { id: cuentaPadreId },
      });

      if (!padre) {
        return NextResponse.json(
          { mensaje: "La cuenta principal seleccionada no existe." },
          { status: 404 }
        );
      }

      if (!padre.activa) {
        return NextResponse.json(
          { mensaje: "No se puede utilizar una cuenta principal inactiva." },
          { status: 400 }
        );
      }

      if (padre.tipo !== tipo) {
        return NextResponse.json(
          { mensaje: "La subcuenta debe pertenecer al mismo tipo de su cuenta principal." },
          { status: 400 }
        );
      }

      if (padre.aceptaMovimientos) {
        return NextResponse.json(
          { mensaje: "La cuenta principal debe configurarse para agrupar subcuentas, no para recibir movimientos." },
          { status: 400 }
        );
      }

      nivel = padre.nivel + 1;
    }

    const cuenta = await prisma.planCuenta.create({
      data: {
        codigo: codigo.trim(),
        nombre: nombre.trim(),
        tipo,
        nivel,
        descripcion:
          typeof descripcion === "string" ? descripcion.trim() || null : null,
        cuentaPadreId: cuentaPadreId || null,
        aceptaMovimientos:
          typeof aceptaMovimientos === "boolean"
            ? aceptaMovimientos
            : true,
        activa: true,
      },
    });

    return NextResponse.json(cuenta, { status: 201 });
  } catch (error) {
    console.error("Error al registrar cuenta contable:", error);
    return NextResponse.json(
      { mensaje: "No se pudo registrar la cuenta contable." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, nombre, descripcion, activa, aceptaMovimientos } = body;

    if (typeof id !== "string" || !id.trim()) {
      return NextResponse.json(
        { mensaje: "Se necesita identificar la cuenta contable." },
        { status: 400 }
      );
    }

    const existente = await prisma.planCuenta.findUnique({
      where: { id },
      include: {
        subcuentas: true,
        detalles: true,
      },
    });

    if (!existente) {
      return NextResponse.json(
        { mensaje: "No se encontró la cuenta contable." },
        { status: 404 }
      );
    }

    if (typeof activa === "boolean" && !activa) {
      if (existente.subcuentas.some((subcuenta) => subcuenta.activa)) {
        return NextResponse.json(
          { mensaje: "Primero debes desactivar las subcuentas." },
          { status: 400 }
        );
      }
    }

    if (typeof aceptaMovimientos === "boolean" && aceptaMovimientos) {
      if (existente.subcuentas.length > 0) {
        return NextResponse.json(
          { mensaje: "Una cuenta con subcuentas no puede recibir movimientos." },
          { status: 400 }
        );
      }
    }

    if (
      typeof aceptaMovimientos === "boolean" &&
      !aceptaMovimientos &&
      existente.detalles.length > 0
    ) {
      return NextResponse.json(
        { mensaje: "No se puede convertir en cuenta agrupadora porque ya tiene movimientos contables." },
        { status: 400 }
      );
    }

    const cuenta = await prisma.planCuenta.update({
      where: { id },
      data: {
        ...(typeof nombre === "string" ? { nombre: nombre.trim() } : {}),
        ...(typeof descripcion === "string"
          ? { descripcion: descripcion.trim() || null }
          : {}),
        ...(typeof activa === "boolean" ? { activa } : {}),
        ...(typeof aceptaMovimientos === "boolean"
          ? { aceptaMovimientos }
          : {}),
      },
    });

    return NextResponse.json(cuenta);
  } catch (error) {
    console.error("Error al actualizar cuenta contable:", error);
    return NextResponse.json(
      { mensaje: "No se pudo actualizar la cuenta contable." },
      { status: 500 }
    );
  }
}
