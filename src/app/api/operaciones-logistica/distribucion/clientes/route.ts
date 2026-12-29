
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const busqueda = searchParams.get("busqueda")?.trim() || "";
    const estado = searchParams.get("estado")?.trim() || "";

    const clientes = await prisma.clienteDistribucion.findMany({
      where: {
        AND: [
          estado ? { estado } : {},
          busqueda
            ? {
                OR: [
                  { nombre: { contains: busqueda, mode: "insensitive" } },
                  { ciNit: { contains: busqueda, mode: "insensitive" } },
                  { telefono: { contains: busqueda, mode: "insensitive" } },
                  { direccion: { contains: busqueda, mode: "insensitive" } },
                  { zona: { contains: busqueda, mode: "insensitive" } },
                ],
              }
            : {},
        ],
      },
      orderBy: { nombre: "asc" },
      include: {
        _count: {
          select: { entregas: true },
        },
      },
    });

    return NextResponse.json(clientes);
  } catch (error) {
    console.error("Error al obtener clientes:", error);
    return NextResponse.json(
      { error: "No se pudieron obtener los clientes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const datos = await request.json();

    const nombre =
      typeof datos.nombre === "string" ? datos.nombre.trim() : "";

    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio." },
        { status: 400 }
      );
    }

    const cliente = await prisma.clienteDistribucion.create({
      data: {
        nombre,
        ciNit:
          typeof datos.ciNit === "string" && datos.ciNit.trim()
            ? datos.ciNit.trim()
            : null,
        telefono:
          typeof datos.telefono === "string" && datos.telefono.trim()
            ? datos.telefono.trim()
            : null,
        direccion:
          typeof datos.direccion === "string" && datos.direccion.trim()
            ? datos.direccion.trim()
            : null,
        zona:
          typeof datos.zona === "string" && datos.zona.trim()
            ? datos.zona.trim()
            : null,
        referencia:
          typeof datos.referencia === "string" && datos.referencia.trim()
            ? datos.referencia.trim()
            : null,
        observaciones:
          typeof datos.observaciones === "string" &&
          datos.observaciones.trim()
            ? datos.observaciones.trim()
            : null,
        estado: "Activo",
      },
    });

    return NextResponse.json(cliente, { status: 201 });
  } catch (error) {
    console.error("Error al registrar cliente:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el cliente." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const datos = await request.json();

    const id = typeof datos.id === "string" ? datos.id : "";
    const nombre =
      typeof datos.nombre === "string" ? datos.nombre.trim() : "";

    if (!id || !nombre) {
      return NextResponse.json(
        { error: "El identificador y el nombre son obligatorios." },
        { status: 400 }
      );
    }

    const estado =
      typeof datos.estado === "string" ? datos.estado.trim() : "Activo";

    if (!["Activo", "Inactivo"].includes(estado)) {
      return NextResponse.json(
        { error: "El estado del cliente no es válido." },
        { status: 400 }
      );
    }

    const cliente = await prisma.clienteDistribucion.update({
      where: { id },
      data: {
        nombre,
        ciNit:
          typeof datos.ciNit === "string" && datos.ciNit.trim()
            ? datos.ciNit.trim()
            : null,
        telefono:
          typeof datos.telefono === "string" && datos.telefono.trim()
            ? datos.telefono.trim()
            : null,
        direccion:
          typeof datos.direccion === "string" && datos.direccion.trim()
            ? datos.direccion.trim()
            : null,
        zona:
          typeof datos.zona === "string" && datos.zona.trim()
            ? datos.zona.trim()
            : null,
        referencia:
          typeof datos.referencia === "string" && datos.referencia.trim()
            ? datos.referencia.trim()
            : null,
        observaciones:
          typeof datos.observaciones === "string" &&
          datos.observaciones.trim()
            ? datos.observaciones.trim()
            : null,
        estado,
      },
    });

    return NextResponse.json(cliente);
  } catch (error) {
    console.error("Error al actualizar cliente:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el cliente." },
      { status: 500 }
    );
  }
}
