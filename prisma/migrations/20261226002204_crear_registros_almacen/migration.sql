-- CreateTable
CREATE TABLE "RegistroAlmacen" (
    "id" TEXT NOT NULL,
    "tipoRegistro" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "responsable" TEXT NOT NULL,
    "ubicacion" TEXT,
    "referencia" TEXT,
    "observaciones" TEXT,
    "cantidadLlenas" INTEGER,
    "cantidadVacias" INTEGER,
    "cantidadObservadas" INTEGER,
    "movimientoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegistroAlmacen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RegistroAlmacen_movimientoId_key" ON "RegistroAlmacen"("movimientoId");

-- CreateIndex
CREATE INDEX "RegistroAlmacen_tipoRegistro_idx" ON "RegistroAlmacen"("tipoRegistro");

-- CreateIndex
CREATE INDEX "RegistroAlmacen_fecha_idx" ON "RegistroAlmacen"("fecha");

-- CreateIndex
CREATE INDEX "RegistroAlmacen_responsable_idx" ON "RegistroAlmacen"("responsable");

-- AddForeignKey
ALTER TABLE "RegistroAlmacen" ADD CONSTRAINT "RegistroAlmacen_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "MovimientoGarrafas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
