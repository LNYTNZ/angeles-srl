/*
  Warnings:

  - Added the required column `responsableApertura` to the `ArqueoCaja` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ArqueoCaja" ADD COLUMN     "responsableApertura" TEXT NOT NULL,
ADD COLUMN     "responsableCierre" TEXT,
ALTER COLUMN "estado" SET DEFAULT 'Abierto';

-- AlterTable
ALTER TABLE "Egreso" ADD COLUMN     "autorizacion" TEXT NOT NULL DEFAULT 'Directo';

-- CreateTable
CREATE TABLE "MovimientoBancario" (
    "id" TEXT NOT NULL,
    "cuentaId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "tipo" TEXT NOT NULL,
    "concepto" TEXT NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimientoBancario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MovimientoBancario_fecha_idx" ON "MovimientoBancario"("fecha");

-- CreateIndex
CREATE INDEX "MovimientoBancario_cuentaId_idx" ON "MovimientoBancario"("cuentaId");

-- AddForeignKey
ALTER TABLE "MovimientoBancario" ADD CONSTRAINT "MovimientoBancario_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "CuentaBancaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
