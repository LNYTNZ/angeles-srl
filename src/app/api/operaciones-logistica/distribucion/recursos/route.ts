
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [camiones, empleados] = await Promise.all([
      prisma.activoOperativo.findMany({
        where: {
          tipo: "Camión",
          estado: "Activo",
        },
        select: {
          id: true,
          codigo: true,
          nombre: true,
          placa: true,
          marca: true,
          modelo: true,
          estado: true,
        },
        orderBy: { nombre: "asc" },
      }),

      prisma.empleado.findMany({
        where: {
          estado: "Activo",
        },
        select: {
          id: true,
          nombres: true,
          apellidos: true,
          ci: true,
          telefono: true,
          cargo: true,
          area: true,
        },
        orderBy: [{ nombres: "asc" }, { apellidos: "asc" }],
      }),
    ]);

    return NextResponse.json({
      camiones,
      empleados,
    });
  } catch (error) {
    console.error("Error al consultar recursos de distribución:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar los recursos disponibles." },
      { status: 500 }
    );
  }
}
