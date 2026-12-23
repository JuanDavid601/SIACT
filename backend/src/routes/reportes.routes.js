async function reportesRoutes(fastify) {
  fastify.get(
    "/api/reportes/activos",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR", "ADMINISTRADOR"),
      ],
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: {
            q: {
              type: "string",
              maxLength: 100,
            },
            dependencia: {
              type: "integer",
              minimum: 1,
            },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const { q, dependencia } = request.query;
        const termino = q?.trim();

        const condicionesAND = [];

        if (termino) {
          condicionesAND.push({
            OR: [
              { placa: { contains: termino, mode: "insensitive" } },
              { codBarras: { contains: termino, mode: "insensitive" } },
              { serial: { contains: termino, mode: "insensitive" } },
              { marca: { contains: termino, mode: "insensitive" } },
              { nombreInventario: { contains: termino, mode: "insensitive" } },
              { responsableActual: { contains: termino, mode: "insensitive" } },
            ],
          });
        }

        if (dependencia) {
          condicionesAND.push({
            idDependencia: dependencia,
          });
        }

        const where = condicionesAND.length > 0 ? { AND: condicionesAND } : {};

        const activos = await fastify.prisma.activo.findMany({
          where,
          orderBy: {
            id: "asc",
          },
          select: {
            id: true,
            nombreInventario: true,
            placa: true,
            codBarras: true,
            serial: true,
            marca: true,
            fechaIngresoBien: true,
            fechaEntrada: true,
            fechaActivacion: true,
            descripcion: true,
            estadoUso: true,
            responsableActual: true,
            dependencia: {
              select: {
                nombreDependencia: true,
              },
            },
          },
        });

        const ExcelJS = require("exceljs");
        const libro = new ExcelJS.Workbook();

        libro.creator = "SIACT";
        libro.created = new Date();

        const hoja = libro.addWorksheet("Inventario de activos");

        hoja.columns = [
          { header: "ID", key: "id", width: 10 },
          {
            header: "Nombre del inventario",
            key: "nombreInventario",
            width: 35,
          },
          { header: "Placa", key: "placa", width: 18 },
          {
            header: "Código de barras",
            key: "codBarras",
            width: 22,
          },
          { header: "Serial", key: "serial", width: 22 },
          { header: "Marca", key: "marca", width: 20 },
          {
            header: "Fecha de ingreso del bien",
            key: "fechaIngresoBien",
            width: 23,
            style: { numFmt: "dd/mm/yyyy" },
          },
          {
            header: "Fecha de entrada",
            key: "fechaEntrada",
            width: 20,
            style: { numFmt: "dd/mm/yyyy" },
          },
          {
            header: "Fecha de activación",
            key: "fechaActivacion",
            width: 22,
            style: { numFmt: "dd/mm/yyyy" },
          },
          {
            header: "Fecha",
            key: "fecha",
            width: 18,
            style: { numFmt: "dd/mm/yyyy" },
          },
          { header: "Descripción", key: "descripcion", width: 40 },
          { header: "Estado de uso", key: "estadoUso", width: 20 },
          {
            header: "Responsable actual",
            key: "responsableActual",
            width: 28,
          },
          {
            header: "Dependencia",
            key: "dependencia",
            width: 35,
          },
        ];

        hoja.getRow(1).font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
        };

        hoja.getRow(1).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF00532B" },
        };

        hoja.getRow(1).alignment = {
          vertical: "middle",
          horizontal: "center",
        };

        for (const activo of activos) {
          hoja.addRow({
            id: activo.id,
            nombreInventario: activo.nombreInventario,
            placa: activo.placa,
            codBarras: activo.codBarras,
            serial: activo.serial,
            marca: activo.marca,
            fechaIngresoBien: activo.fechaIngresoBien,
            fechaEntrada: activo.fechaEntrada,
            fechaActivacion: activo.fechaActivacion,
            fecha: activo.fecha,
            descripcion: activo.descripcion,
            estadoUso: activo.estadoUso,
            responsableActual: activo.responsableActual,
            dependencia: activo.dependencia?.nombreDependencia ?? "",
          });
        }

        hoja.views = [
          {
            state: "frozen",
            ySplit: 1,
          },
        ];

        hoja.autoFilter = {
          from: "A1",
          to: "N1",
        };

        const archivo = await libro.xlsx.writeBuffer();

        return reply
          .header(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          )
          .header("Content-Disposition", 'attachment; filename="activos.xlsx"')
          .header("Cache-Control", "no-store")
          .send(Buffer.from(archivo));
      } catch (error) {
        request.log.error(
          { err: error },
          "Error al generar el reporte de activos",
        );

        return reply.code(500).send({
          error: "Error al generar el reporte de activos",
        });
      }
    },
  );
}

module.exports = reportesRoutes;
