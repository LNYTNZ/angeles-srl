-- CreateTable
CREATE TABLE "InventarioGarrafas" (
    "id" TEXT NOT NULL DEFAULT 'principal',
    "llenas" INTEGER NOT NULL DEFAULT 0,
    "vacias" INTEGER NOT NULL DEFAULT 0,
    "observadas" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventarioGarrafas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoGarrafas" (
    "id" TEXT NOT NULL,
    "tipoMovimiento" TEXT NOT NULL,
    "estadoOrigen" TEXT,
    "estadoDestino" TEXT,
    "cantidad" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "responsable" TEXT NOT NULL,
    "referencia" TEXT,
    "observaciones" TEXT,
    "activoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MovimientoGarrafas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MovimientoGarrafas_tipoMovimiento_idx" ON "MovimientoGarrafas"("tipoMovimiento");

-- CreateIndex
CREATE INDEX "MovimientoGarrafas_fecha_idx" ON "MovimientoGarrafas"("fecha");

-- CreateIndex
CREATE INDEX "MovimientoGarrafas_estadoOrigen_idx" ON "MovimientoGarrafas"("estadoOrigen");

-- CreateIndex
CREATE INDEX "MovimientoGarrafas_estadoDestino_idx" ON "MovimientoGarrafas"("estadoDestino");

-- CreateIndex
CREATE INDEX "MovimientoGarrafas_activoId_idx" ON "MovimientoGarrafas"("activoId");

-- AddForeignKey
ALTER TABLE "MovimientoGarrafas" ADD CONSTRAINT "MovimientoGarrafas_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "ActivoOperativo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
