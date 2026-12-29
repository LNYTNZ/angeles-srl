
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const TIPOS_VALIDOS = [
  "Camión",
  "Instalación",
  "Equipo",
  "Vehículo",
  "Otro",
];

const ESTADOS_VALIDOS = [
  "Activo",
  "En mantenimiento",
  "Inactivo",
];

function textoValido(valor: unknown, maximo: number): valor is string {
  return (
    typeof valor === "string" &&
    valor.trim().length > 0 &&
    valor.trim().length <= maximo
  );
}

function textoOpcional(valor: unknown, maximo: number) {
  if (valor === undefined || valor === null || valor === "") {
    return null;
  }

  if (typeof valor !== "string" || valor.trim().length > maximo) {
    return undefined;
  }

  return valor.trim();
}

// GET: listar activos operativos
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const busqueda = searchParams.get("buscar")?.trim() || "";
    const tipo = searchParams.get("tipo") || "";
    const estado = searchParams.get("estado") || "";

    const activos = await prisma.activoOperativo.findMany({
      where: {
        AND: [
          busqueda
            ? {
                OR: [
                  { codigo: { contains: busqueda, mode: "insensitive" } },
                  { nombre: { contains: busqueda, mode: "insensitive" } },
                  { placa: { contains: busqueda, mode: "insensitive" } },
                  { marca: { contains: busqueda, mode: "insensitive" } },
                  { modelo: { contains: busqueda, mode: "insensitive" } },
                  { ubicacion: { contains: busqueda, mode: "insensitive" } },
                ],
              }
            : {},
          tipo ? { tipo } : {},
          estado ? { estado } : {},
        ],
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return NextResponse.json(activos);
  } catch (error) {
    console.error("Error al listar activos:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar los activos operativos." },
      { status: 500 }
    );
  }
}

// POST: registrar un activo operativo
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const codigo = body.codigo;
    const tipo = body.tipo;
    const nombre = body.nombre;
    const placa = textoOpcional(body.placa, 30);
    const marca = textoOpcional(body.marca, 80);
    const modelo = textoOpcional(body.modelo, 80);
    const ubicacion = textoOpcional(body.ubicacion, 150);
    const descripcion = textoOpcional(body.descripcion, 1000);
    const observaciones = textoOpcional(body.observaciones, 1000);
    const estado = body.estado ?? "Activo";

    if (!textoValido(codigo, 30)) {
      return NextResponse.json(
        { error: "El código es obligatorio y debe tener máximo 30 caracteres." },
        { status: 400 }
      );
    }

    if (!TIPOS_VALIDOS.includes(tipo)) {
      return NextResponse.json(
        { error: "El tipo de activo no es válido." },
        { status: 400 }
      );
    }

    if (!textoValido(nombre, 120)) {
      return NextResponse.json(
        { error: "El nombre es obligatorio y debe tener máximo 120 caracteres." },
        { status: 400 }
      );
    }

    if (
      placa === undefined ||
      marca === undefined ||
      modelo === undefined ||
      ubicacion === undefined ||
      descripcion === undefined ||
      observaciones === undefined
    ) {
      return NextResponse.json(
        { error: "Uno o más campos opcionales tienen un formato no válido." },
        { status: 400 }
      );
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json(
        { error: "El estado del activo no es válido." },
        { status: 400 }
      );
    }

    const codigoLimpio = codigo.trim().toUpperCase();
    const placaLimpia = placa?.toUpperCase() ?? null;

    const existente = await prisma.activoOperativo.findFirst({
      where: {
        OR: [
          { codigo: codigoLimpio },
          ...(placaLimpia ? [{ placa: placaLimpia }] : []),
        ],
      },
    });

    if (existente) {
      return NextResponse.json(
        {
          error:
            existente.codigo === codigoLimpio
              ? "Ya existe un activo con ese código."
              : "Ya existe un activo registrado con esa placa.",
        },
        { status: 409 }
      );
    }

    const activo = await prisma.activoOperativo.create({
      data: {
        codigo: codigoLimpio,
        tipo,
        nombre: nombre.trim(),
        placa: placaLimpia,
        marca,
        modelo,
        ubicacion,
        descripcion,
        estado,
        observaciones,
      },
    });

    return NextResponse.json(activo, { status: 201 });
  } catch (error) {
    console.error("Error al registrar activo:", error);

    return NextResponse.json(
      { error: "No se pudo registrar el activo operativo." },
      { status: 500 }
    );
  }
}

// PUT: actualizar un activo operativo
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    if (!textoValido(body.id, 100)) {
      return NextResponse.json(
        { error: "El identificador del activo no es válido." },
        { status: 400 }
      );
    }

    const codigo = body.codigo;
    const tipo = body.tipo;
    const nombre = body.nombre;
    const placa = textoOpcional(body.placa, 30);
    const marca = textoOpcional(body.marca, 80);
    const modelo = textoOpcional(body.modelo, 80);
    const ubicacion = textoOpcional(body.ubicacion, 150);
    const descripcion = textoOpcional(body.descripcion, 1000);
    const observaciones = textoOpcional(body.observaciones, 1000);
    const estado = body.estado;

    if (
      !textoValido(codigo, 30) ||
      !textoValido(nombre, 120) ||
      !TIPOS_VALIDOS.includes(tipo) ||
      !ESTADOS_VALIDOS.includes(estado)
    ) {
      return NextResponse.json(
        { error: "Los datos principales del activo no son válidos." },
        { status: 400 }
      );
    }

    if (
      placa === undefined ||
      marca === undefined ||
      modelo === undefined ||
      ubicacion === undefined ||
      descripcion === undefined ||
      observaciones === undefined
    ) {
      return NextResponse.json(
        { error: "Uno o más campos opcionales tienen un formato no válido." },
        { status: 400 }
      );
    }

    const codigoLimpio = codigo.trim().toUpperCase();
    const placaLimpia = placa?.toUpperCase() ?? null;

    const duplicado = await prisma.activoOperativo.findFirst({
      where: {
        id: { not: body.id },
        OR: [
          { codigo: codigoLimpio },
          ...(placaLimpia ? [{ placa: placaLimpia }] : []),
        ],
      },
    });

    if (duplicado) {
      return NextResponse.json(
        {
          error:
            duplicado.codigo === codigoLimpio
              ? "Otro activo ya utiliza ese código."
              : "Otro activo ya utiliza esa placa.",
        },
        { status: 409 }
      );
    }

    const activo = await prisma.activoOperativo.update({
      where: { id: body.id },
      data: {
        codigo: codigoLimpio,
        tipo,
        nombre: nombre.trim(),
        placa: placaLimpia,
        marca,
        modelo,
        ubicacion,
        descripcion,
        estado,
        observaciones,
      },
    });

    return NextResponse.json(activo);
  } catch (error) {
    console.error("Error al actualizar activo:", error);

    return NextResponse.json(
      { error: "No se pudo actualizar el activo operativo." },
      { status: 500 }
    );
  }
}

// DELETE: eliminar un activo sin registros relacionados
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Debes indicar el activo que deseas eliminar." },
        { status: 400 }
      );
    }

    const activo = await prisma.activoOperativo.findUnique({
      where: { id },
      include: {
        controles: { select: { id: true } },
        inspecciones: { select: { id: true } },
        documentos: { select: { id: true } },
        incidentes: { select: { id: true } },
      },
    });

    if (!activo) {
      return NextResponse.json(
        { error: "El activo operativo no existe." },
        { status: 404 }
      );
    }

    const tieneRelaciones =
      activo.controles.length > 0 ||
      activo.inspecciones.length > 0 ||
      activo.documentos.length > 0 ||
      activo.incidentes.length > 0;

    if (tieneRelaciones) {
      return NextResponse.json(
        {
          error:
            "No se puede eliminar este activo porque tiene controles, inspecciones, documentos o incidentes relacionados. Puedes cambiar su estado a Inactivo.",
        },
        { status: 409 }
      );
    }

    await prisma.activoOperativo.delete({
      where: { id },
    });

    return NextResponse.json({
      mensaje: "Activo operativo eliminado correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar activo:", error);

    return NextResponse.json(
      { error: "No se pudo eliminar el activo operativo." },
      { status: 500 }
    );
  }
}
