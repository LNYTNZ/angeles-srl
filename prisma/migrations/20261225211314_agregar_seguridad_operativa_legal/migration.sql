-- CreateTable
CREATE TABLE "ActivoOperativo" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "placa" TEXT,
    "marca" TEXT,
    "modelo" TEXT,
    "ubicacion" TEXT,
    "descripcion" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'Activo',
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivoOperativo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlSeguridad" (
    "id" TEXT NOT NULL,
    "activoId" TEXT,
    "categoria" TEXT NOT NULL,
    "elemento" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "responsable" TEXT,
    "fechaControl" TIMESTAMP(3) NOT NULL,
    "proximoControl" TIMESTAMP(3),
    "resultado" TEXT NOT NULL DEFAULT 'Pendiente',
    "estado" TEXT NOT NULL DEFAULT 'Pendiente',
    "observaciones" TEXT,
    "accionCorrectiva" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ControlSeguridad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inspeccion" (
    "id" TEXT NOT NULL,
    "activoId" TEXT,
    "numero" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "inspector" TEXT NOT NULL,
    "resultado" TEXT NOT NULL DEFAULT 'Pendiente',
    "estado" TEXT NOT NULL DEFAULT 'Pendiente',
    "observaciones" TEXT,
    "hallazgos" TEXT,
    "accionesCorrectivas" TEXT,
    "fechaSeguimiento" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Inspeccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoLegal" (
    "id" TEXT NOT NULL,
    "activoId" TEXT,
    "tipo" TEXT NOT NULL,
    "numero" TEXT,
    "titulo" TEXT NOT NULL,
    "entidadEmisora" TEXT,
    "responsable" TEXT,
    "fechaEmision" TIMESTAMP(3),
    "fechaVencimiento" TIMESTAMP(3),
    "estado" TEXT NOT NULL DEFAULT 'Vigente',
    "descripcion" TEXT,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentoLegal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Incidente" (
    "id" TEXT NOT NULL,
    "activoId" TEXT,
    "numero" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "gravedad" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "lugar" TEXT NOT NULL,
    "personaReporta" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "causas" TEXT,
    "consecuencias" TEXT,
    "medidasAdoptadas" TEXT,
    "accionesCorrectivas" TEXT,
    "responsable" TEXT,
    "fechaSeguimiento" TIMESTAMP(3),
    "estado" TEXT NOT NULL DEFAULT 'Abierto',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Incidente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdjuntoSeguridad" (
    "id" TEXT NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "nombreAlmacenado" TEXT NOT NULL,
    "rutaArchivo" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "controlId" TEXT,
    "inspeccionId" TEXT,
    "documentoLegalId" TEXT,
    "incidenteId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdjuntoSeguridad_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ActivoOperativo_codigo_key" ON "ActivoOperativo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "ActivoOperativo_placa_key" ON "ActivoOperativo"("placa");

-- CreateIndex
CREATE INDEX "ActivoOperativo_tipo_idx" ON "ActivoOperativo"("tipo");

-- CreateIndex
CREATE INDEX "ActivoOperativo_estado_idx" ON "ActivoOperativo"("estado");

-- CreateIndex
CREATE INDEX "ActivoOperativo_nombre_idx" ON "ActivoOperativo"("nombre");

-- CreateIndex
CREATE INDEX "ControlSeguridad_activoId_idx" ON "ControlSeguridad"("activoId");

-- CreateIndex
CREATE INDEX "ControlSeguridad_categoria_idx" ON "ControlSeguridad"("categoria");

-- CreateIndex
CREATE INDEX "ControlSeguridad_fechaControl_idx" ON "ControlSeguridad"("fechaControl");

-- CreateIndex
CREATE INDEX "ControlSeguridad_estado_idx" ON "ControlSeguridad"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "Inspeccion_numero_key" ON "Inspeccion"("numero");

-- CreateIndex
CREATE INDEX "Inspeccion_activoId_idx" ON "Inspeccion"("activoId");

-- CreateIndex
CREATE INDEX "Inspeccion_fecha_idx" ON "Inspeccion"("fecha");

-- CreateIndex
CREATE INDEX "Inspeccion_resultado_idx" ON "Inspeccion"("resultado");

-- CreateIndex
CREATE INDEX "Inspeccion_estado_idx" ON "Inspeccion"("estado");

-- CreateIndex
CREATE INDEX "DocumentoLegal_activoId_idx" ON "DocumentoLegal"("activoId");

-- CreateIndex
CREATE INDEX "DocumentoLegal_tipo_idx" ON "DocumentoLegal"("tipo");

-- CreateIndex
CREATE INDEX "DocumentoLegal_numero_idx" ON "DocumentoLegal"("numero");

-- CreateIndex
CREATE INDEX "DocumentoLegal_estado_idx" ON "DocumentoLegal"("estado");

-- CreateIndex
CREATE INDEX "DocumentoLegal_fechaVencimiento_idx" ON "DocumentoLegal"("fechaVencimiento");

-- CreateIndex
CREATE UNIQUE INDEX "Incidente_numero_key" ON "Incidente"("numero");

-- CreateIndex
CREATE INDEX "Incidente_activoId_idx" ON "Incidente"("activoId");

-- CreateIndex
CREATE INDEX "Incidente_fecha_idx" ON "Incidente"("fecha");

-- CreateIndex
CREATE INDEX "Incidente_tipo_idx" ON "Incidente"("tipo");

-- CreateIndex
CREATE INDEX "Incidente_gravedad_idx" ON "Incidente"("gravedad");

-- CreateIndex
CREATE INDEX "Incidente_estado_idx" ON "Incidente"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "AdjuntoSeguridad_nombreAlmacenado_key" ON "AdjuntoSeguridad"("nombreAlmacenado");

-- CreateIndex
CREATE INDEX "AdjuntoSeguridad_controlId_idx" ON "AdjuntoSeguridad"("controlId");

-- CreateIndex
CREATE INDEX "AdjuntoSeguridad_inspeccionId_idx" ON "AdjuntoSeguridad"("inspeccionId");

-- CreateIndex
CREATE INDEX "AdjuntoSeguridad_documentoLegalId_idx" ON "AdjuntoSeguridad"("documentoLegalId");

-- CreateIndex
CREATE INDEX "AdjuntoSeguridad_incidenteId_idx" ON "AdjuntoSeguridad"("incidenteId");

-- CreateIndex
CREATE INDEX "AdjuntoSeguridad_createdAt_idx" ON "AdjuntoSeguridad"("createdAt");

-- AddForeignKey
ALTER TABLE "ControlSeguridad" ADD CONSTRAINT "ControlSeguridad_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "ActivoOperativo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inspeccion" ADD CONSTRAINT "Inspeccion_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "ActivoOperativo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoLegal" ADD CONSTRAINT "DocumentoLegal_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "ActivoOperativo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incidente" ADD CONSTRAINT "Incidente_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "ActivoOperativo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdjuntoSeguridad" ADD CONSTRAINT "AdjuntoSeguridad_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "ControlSeguridad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdjuntoSeguridad" ADD CONSTRAINT "AdjuntoSeguridad_inspeccionId_fkey" FOREIGN KEY ("inspeccionId") REFERENCES "Inspeccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdjuntoSeguridad" ADD CONSTRAINT "AdjuntoSeguridad_documentoLegalId_fkey" FOREIGN KEY ("documentoLegalId") REFERENCES "DocumentoLegal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdjuntoSeguridad" ADD CONSTRAINT "AdjuntoSeguridad_incidenteId_fkey" FOREIGN KEY ("incidenteId") REFERENCES "Incidente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
