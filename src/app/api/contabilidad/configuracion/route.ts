
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

function errorRespuesta(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

export async function GET() {
  try {
    const configuraciones = await prisma.configuracionContable.findMany({
      orderBy: { nombre: "asc" },
      include: {
        cuenta: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            tipo: true,
            activa: true,
            aceptaMovimientos: true,
          },
        },
      },
    });

    return NextResponse.json(configuraciones);
  } catch (error) {
    console.error("Error al listar configuraciones contables:", error);
    return errorRespuesta("No se pudieron obtener las configuraciones.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const clave = String(body.clave ?? "").trim().toUpperCase();
    const nombre = String(body.nombre ?? "").trim();
    const descripcion = String(body.descripcion ?? "").trim();
    const cuentaId = String(body.cuentaId ?? "").trim();

    if (!clave || !nombre || !cuentaId) {
      return errorRespuesta(
        "La clave, el nombre y la cuenta contable son obligatorios."
      );
    }

    if (!/^[A-Z0-9_]+$/.test(clave)) {
      return errorRespuesta(
        "La clave solo puede contener letras, números y guion bajo."
      );
    }

    const existente = await prisma.configuracionContable.findUnique({
      where: { clave },
    });

    if (existente) {
      return errorRespuesta("Ya existe una configuración con esa clave.");
    }

    const cuenta = await prisma.planCuenta.findUnique({
      where: { id: cuentaId },
    });

    if (!cuenta || !cuenta.activa || !cuenta.aceptaMovimientos) {
      return errorRespuesta(
        "La cuenta seleccionada no existe, está inactiva o no acepta movimientos."
      );
    }

    const configuracion = await prisma.configuracionContable.create({
      data: {
        clave,
        nombre,
        descripcion: descripcion || null,
        cuentaId,
      },
      include: {
        cuenta: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            tipo: true,
            activa: true,
            aceptaMovimientos: true,
          },
        },
      },
    });

    return NextResponse.json(configuracion, { status: 201 });
  } catch (error) {
    console.error("Error al crear configuración contable:", error);
    return errorRespuesta("No se pudo crear la configuración.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    const id = String(body.id ?? "").trim();

    if (!id) {
      return errorRespuesta("El identificador es obligatorio.");
    }

    const existente = await prisma.configuracionContable.findUnique({
      where: { id },
    });

    if (!existente) {
      return errorRespuesta("La configuración no existe.", 404);
    }

    const data: {
      nombre?: string;
      descripcion?: string | null;
      cuentaId?: string;
      activa?: boolean;
    } = {};

    if (body.nombre !== undefined) {
      const nombre = String(body.nombre).trim();

      if (!nombre) {
        return errorRespuesta("El nombre no puede estar vacío.");
      }

      data.nombre = nombre;
    }

    if (body.descripcion !== undefined) {
      const descripcion = String(body.descripcion).trim();
      data.descripcion = descripcion || null;
    }

    if (body.cuentaId !== undefined) {
      const cuentaId = String(body.cuentaId).trim();

      const cuenta = await prisma.planCuenta.findUnique({
        where: { id: cuentaId },
      });

      if (!cuenta || !cuenta.activa || !cuenta.aceptaMovimientos) {
        return errorRespuesta(
          "La cuenta seleccionada no existe, está inactiva o no acepta movimientos."
        );
      }

      data.cuentaId = cuentaId;
    }

    if (body.activa !== undefined) {
      if (typeof body.activa !== "boolean") {
        return errorRespuesta("El estado debe ser verdadero o falso.");
      }

      data.activa = body.activa;
    }

    const actualizada = await prisma.configuracionContable.update({
      where: { id },
      data,
      include: {
        cuenta: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            tipo: true,
            activa: true,
            aceptaMovimientos: true,
          },
        },
      },
    });

    return NextResponse.json(actualizada);
  } catch (error) {
    console.error("Error al actualizar configuración contable:", error);
    return errorRespuesta("No se pudo actualizar la configuración.", 500);
  }
}
