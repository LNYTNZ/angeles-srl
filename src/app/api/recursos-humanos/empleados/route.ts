
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const AREAS_VALIDAS = [
  "Administración y Finanzas",
  "Comercial y Atención al Cliente",
  "Operaciones y Logística",
  "Recursos Humanos",
  "Seguridad Operativa y Legal",
  "Gerencia General",
];

function respuestaError(mensaje: string, estado = 400) {
  return NextResponse.json({ error: mensaje }, { status: estado });
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function fechaValida(valor: unknown): Date | null {
  if (typeof valor !== "string" || !valor.trim()) return null;

  const fecha = new Date(`${valor}T12:00:00`);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function formatoEmpleado(empleado: {
  id: string;
  ci: string | null;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  correo: string | null;
  cargo: string;
  area: string;
  fechaIngreso: Date;
  salarioBasico: unknown;
  estado: string;
  observaciones: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...empleado,
    fechaIngreso: empleado.fechaIngreso.toISOString().slice(0, 10),
    salarioBasico:
      empleado.salarioBasico === null
        ? null
        : Number(empleado.salarioBasico),
  };
}

export async function GET(request: NextRequest) {
  try {
    const busqueda = texto(request.nextUrl.searchParams.get("busqueda"));
    const estado = texto(request.nextUrl.searchParams.get("estado"));
    const area = texto(request.nextUrl.searchParams.get("area"));

    const empleados = await prisma.empleado.findMany({
      where: {
        ...(estado && estado !== "Todos" ? { estado } : {}),
        ...(area && area !== "Todas" ? { area } : {}),
        ...(busqueda
          ? {
              OR: [
                { nombres: { contains: busqueda, mode: "insensitive" } },
                { apellidos: { contains: busqueda, mode: "insensitive" } },
                { ci: { contains: busqueda, mode: "insensitive" } },
                { cargo: { contains: busqueda, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [
        { estado: "asc" },
        { apellidos: "asc" },
        { nombres: "asc" },
      ],
    });

    return NextResponse.json(empleados.map(formatoEmpleado));
  } catch (error) {
    console.error("Error al obtener empleados:", error);
    return respuestaError("No se pudieron obtener los empleados.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const ci = texto(body.ci) || null;
    const nombres = texto(body.nombres);
    const apellidos = texto(body.apellidos);
    const telefono = texto(body.telefono) || null;
    const correo = texto(body.correo) || null;
    const cargo = texto(body.cargo);
    const area = texto(body.area);
    const estado = texto(body.estado) || "Activo";
    const observaciones = texto(body.observaciones) || null;

    const fechaIngreso = body.fechaIngreso
      ? fechaValida(body.fechaIngreso)
      : new Date();

    if (!nombres || !apellidos || !cargo || !area) {
      return respuestaError(
        "Nombres, apellidos, cargo y área son obligatorios."
      );
    }

    if (!AREAS_VALIDAS.includes(area)) {
      return respuestaError("El área seleccionada no es válida.");
    }

    if (!["Activo", "Inactivo"].includes(estado)) {
      return respuestaError("El estado del empleado no es válido.");
    }

    if (!fechaIngreso) {
      return respuestaError("La fecha de ingreso no es válida.");
    }

    let salarioBasico: number | null = null;

    if (
      body.salarioBasico !== "" &&
      body.salarioBasico !== null &&
      body.salarioBasico !== undefined
    ) {
      salarioBasico = Number(body.salarioBasico);

      if (!Number.isFinite(salarioBasico) || salarioBasico < 0) {
        return respuestaError(
          "El salario básico debe ser un monto válido."
        );
      }
    }

    const empleado = await prisma.empleado.create({
      data: {
        ci,
        nombres,
        apellidos,
        telefono,
        correo,
        cargo,
        area,
        fechaIngreso,
        salarioBasico,
        estado,
        observaciones,
      },
    });

    return NextResponse.json(formatoEmpleado(empleado), {
      status: 201,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return respuestaError(
        "Ya existe un trabajador con ese CI.",
        409
      );
    }

    console.error("Error al registrar empleado:", error);
    return respuestaError("No se pudo registrar el empleado.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const id = texto(body.id);

    if (!id) {
      return respuestaError(
        "No se recibió el identificador del empleado."
      );
    }

    const existente = await prisma.empleado.findUnique({
      where: { id },
    });

    if (!existente) {
      return respuestaError("El empleado no existe.", 404);
    }

    const data: {
      ci?: string | null;
      nombres?: string;
      apellidos?: string;
      telefono?: string | null;
      correo?: string | null;
      cargo?: string;
      area?: string;
      fechaIngreso?: Date;
      salarioBasico?: number | null;
      estado?: string;
      observaciones?: string | null;
    } = {};

    if (body.ci !== undefined) data.ci = texto(body.ci) || null;
    if (body.nombres !== undefined) data.nombres = texto(body.nombres);
    if (body.apellidos !== undefined) data.apellidos = texto(body.apellidos);
    if (body.telefono !== undefined) {
      data.telefono = texto(body.telefono) || null;
    }
    if (body.correo !== undefined) {
      data.correo = texto(body.correo) || null;
    }
    if (body.cargo !== undefined) data.cargo = texto(body.cargo);
    if (body.area !== undefined) data.area = texto(body.area);
    if (body.observaciones !== undefined) {
      data.observaciones = texto(body.observaciones) || null;
    }

    if (body.fechaIngreso !== undefined) {
      const fecha = fechaValida(body.fechaIngreso);

      if (!fecha) {
        return respuestaError("La fecha de ingreso no es válida.");
      }

      data.fechaIngreso = fecha;
    }

    if (body.salarioBasico !== undefined) {
      if (body.salarioBasico === "" || body.salarioBasico === null) {
        data.salarioBasico = null;
      } else {
        const salario = Number(body.salarioBasico);

        if (!Number.isFinite(salario) || salario < 0) {
          return respuestaError(
            "El salario básico debe ser un monto válido."
          );
        }

        data.salarioBasico = salario;
      }
    }

    if (body.estado !== undefined) {
      const estado = texto(body.estado);

      if (!["Activo", "Inactivo"].includes(estado)) {
        return respuestaError("El estado del empleado no es válido.");
      }

      data.estado = estado;
    }

    if (data.area !== undefined && !AREAS_VALIDAS.includes(data.area)) {
      return respuestaError("El área seleccionada no es válida.");
    }

    if (data.nombres !== undefined && !data.nombres) {
      return respuestaError("Los nombres son obligatorios.");
    }

    if (data.apellidos !== undefined && !data.apellidos) {
      return respuestaError("Los apellidos son obligatorios.");
    }

    if (data.cargo !== undefined && !data.cargo) {
      return respuestaError("El cargo es obligatorio.");
    }

    const empleado = await prisma.empleado.update({
      where: { id },
      data,
    });

    return NextResponse.json(formatoEmpleado(empleado));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return respuestaError(
        "Ya existe otro trabajador con ese CI.",
        409
      );
    }

    console.error("Error al actualizar empleado:", error);
    return respuestaError("No se pudo actualizar el empleado.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = texto(request.nextUrl.searchParams.get("id"));

    if (!id) {
      return respuestaError(
        "No se recibió el identificador del empleado."
      );
    }

    const empleado = await prisma.empleado.findUnique({
      where: { id },
      select: {
        id: true,
        nombres: true,
        apellidos: true,
        _count: {
          select: {
            asistencias: true,
            planillas: true,
            documentos: true,
          },
        },
      },
    });

    if (!empleado) {
      return respuestaError("El empleado no existe.", 404);
    }

    const { asistencias, planillas, documentos } = empleado._count;

    if (asistencias > 0 || planillas > 0 || documentos > 0) {
      return NextResponse.json(
        {
          error:
            "No se puede eliminar este empleado porque tiene registros relacionados.",
          relacionados: {
            asistencias,
            planillas,
            documentos,
          },
          recomendacion:
            "Si el empleado ya no trabaja en la empresa, utiliza la opción Desactivar.",
        },
        { status: 409 }
      );
    }

    await prisma.empleado.delete({
      where: { id },
    });

    return NextResponse.json({
      mensaje: "Empleado eliminado correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar empleado:", error);
    return respuestaError("No se pudo eliminar el empleado.", 500);
  }
}
