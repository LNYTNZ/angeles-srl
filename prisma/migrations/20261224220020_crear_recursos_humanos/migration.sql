-- CreateTable
CREATE TABLE "Empleado" (
    "id" TEXT NOT NULL,
    "ci" TEXT,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "telefono" TEXT,
    "correo" TEXT,
    "cargo" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "fechaIngreso" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "salarioBasico" DECIMAL(14,2),
    "estado" TEXT NOT NULL DEFAULT 'Activo',
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Empleado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Empleado_ci_key" ON "Empleado"("ci");

-- CreateIndex
CREATE INDEX "Empleado_nombres_apellidos_idx" ON "Empleado"("nombres", "apellidos");

-- CreateIndex
CREATE INDEX "Empleado_cargo_idx" ON "Empleado"("cargo");

-- CreateIndex
CREATE INDEX "Empleado_area_idx" ON "Empleado"("area");

-- CreateIndex
CREATE INDEX "Empleado_estado_idx" ON "Empleado"("estado");
