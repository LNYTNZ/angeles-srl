-- CreateTable
CREATE TABLE "Planilla" (
    "id" TEXT NOT NULL,
    "empleadoId" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "salarioBasico" DECIMAL(14,2) NOT NULL,
    "bonos" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "descuentos" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "liquidoPagable" DECIMAL(14,2) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'Pendiente',
    "fechaPago" TIMESTAMP(3),
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Planilla_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Planilla_mes_anio_idx" ON "Planilla"("mes", "anio");

-- CreateIndex
CREATE INDEX "Planilla_estado_idx" ON "Planilla"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "Planilla_empleadoId_mes_anio_key" ON "Planilla"("empleadoId", "mes", "anio");

-- AddForeignKey
ALTER TABLE "Planilla" ADD CONSTRAINT "Planilla_empleadoId_fkey" FOREIGN KEY ("empleadoId") REFERENCES "Empleado"("id") ON DELETE CASCADE ON UPDATE CASCADE;
