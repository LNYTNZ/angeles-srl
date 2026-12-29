-- AlterTable
ALTER TABLE "MovimientoGarrafas" ADD COLUMN     "entregaDistribucionId" TEXT;

-- CreateTable
CREATE TABLE "ClienteDistribucion" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ciNit" TEXT,
    "telefono" TEXT,
    "direccion" TEXT,
    "zona" TEXT,
    "referencia" TEXT,
    "observaciones" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'Activo',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClienteDistribucion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ViajeDistribucion" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "fechaProgramada" TIMESTAMP(3) NOT NULL,
    "fechaInicio" TIMESTAMP(3),
    "fechaFin" TIMESTAMP(3),
    "origen" TEXT,
    "destino" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'Programado',
    "observaciones" TEXT,
    "camionId" TEXT NOT NULL,
    "conductorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ViajeDistribucion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntregaDistribucion" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "fechaProgramada" TIMESTAMP(3),
    "fechaEntrega" TIMESTAMP(3),
    "direccionEntrega" TEXT,
    "zona" TEXT,
    "tipoOperacion" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'Pendiente',
    "cantidadEntregada" INTEGER NOT NULL DEFAULT 0,
    "cantidadRecibida" INTEGER NOT NULL DEFAULT 0,
    "cantidadDevuelta" INTEGER NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "clienteId" TEXT NOT NULL,
    "viajeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EntregaDistribucion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClienteDistribucion_nombre_idx" ON "ClienteDistribucion"("nombre");

-- CreateIndex
CREATE INDEX "ClienteDistribucion_telefono_idx" ON "ClienteDistribucion"("telefono");

-- CreateIndex
CREATE INDEX "ClienteDistribucion_estado_idx" ON "ClienteDistribucion"("estado");

-- CreateIndex
CREATE INDEX "ClienteDistribucion_zona_idx" ON "ClienteDistribucion"("zona");

-- CreateIndex
CREATE UNIQUE INDEX "ViajeDistribucion_codigo_key" ON "ViajeDistribucion"("codigo");

-- CreateIndex
CREATE INDEX "ViajeDistribucion_fechaProgramada_idx" ON "ViajeDistribucion"("fechaProgramada");

-- CreateIndex
CREATE INDEX "ViajeDistribucion_estado_idx" ON "ViajeDistribucion"("estado");

-- CreateIndex
CREATE INDEX "ViajeDistribucion_camionId_idx" ON "ViajeDistribucion"("camionId");

-- CreateIndex
CREATE INDEX "ViajeDistribucion_conductorId_idx" ON "ViajeDistribucion"("conductorId");

-- CreateIndex
CREATE UNIQUE INDEX "EntregaDistribucion_codigo_key" ON "EntregaDistribucion"("codigo");

-- CreateIndex
CREATE INDEX "EntregaDistribucion_fechaProgramada_idx" ON "EntregaDistribucion"("fechaProgramada");

-- CreateIndex
CREATE INDEX "EntregaDistribucion_fechaEntrega_idx" ON "EntregaDistribucion"("fechaEntrega");

-- CreateIndex
CREATE INDEX "EntregaDistribucion_estado_idx" ON "EntregaDistribucion"("estado");

-- CreateIndex
CREATE INDEX "EntregaDistribucion_tipoOperacion_idx" ON "EntregaDistribucion"("tipoOperacion");

-- CreateIndex
CREATE INDEX "EntregaDistribucion_clienteId_idx" ON "EntregaDistribucion"("clienteId");

-- CreateIndex
CREATE INDEX "EntregaDistribucion_viajeId_idx" ON "EntregaDistribucion"("viajeId");

-- AddForeignKey
ALTER TABLE "MovimientoGarrafas" ADD CONSTRAINT "MovimientoGarrafas_entregaDistribucionId_fkey" FOREIGN KEY ("entregaDistribucionId") REFERENCES "EntregaDistribucion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ViajeDistribucion" ADD CONSTRAINT "ViajeDistribucion_camionId_fkey" FOREIGN KEY ("camionId") REFERENCES "ActivoOperativo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ViajeDistribucion" ADD CONSTRAINT "ViajeDistribucion_conductorId_fkey" FOREIGN KEY ("conductorId") REFERENCES "Empleado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntregaDistribucion" ADD CONSTRAINT "EntregaDistribucion_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ClienteDistribucion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntregaDistribucion" ADD CONSTRAINT "EntregaDistribucion_viajeId_fkey" FOREIGN KEY ("viajeId") REFERENCES "ViajeDistribucion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
