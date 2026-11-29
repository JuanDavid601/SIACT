const { IDS_CATEGORIAS, condicionCategoria } = require("../utils/categorias");

async function activosRoutes(fastify) {
  fastify.get(
    "/api/activos",
    {
      preHandler: [fastify.authenticate],
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: {
            page: { type: "integer", minimum: 1, default: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 25 },
            q: { type: "string", maxLength: 100 },
            categoria: { type: "string", enum: IDS_CATEGORIAS },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const { page, limit, q, categoria } = request.query;
        const termino = q?.trim();

        const condicionesAND = [];

        if (termino) {
          condicionesAND.push({
            OR: [
              { placa: { contains: termino, mode: "insensitive" } },
              { codBarras: { contains: termino, mode: "insensitive" } },
              { serial: { contains: termino, mode: "insensitive" } },
              { marca: { contains: termino, mode: "insensitive" } },
              {
                nombreInventario: { contains: termino, mode: "insensitive" },
              },
              {
                responsableActual: { contains: termino, mode: "insensitive" },
              },
            ],
          });
        }

        if (categoria) {
          condicionesAND.push(condicionCategoria(categoria));
        }

        const where = condicionesAND.length > 0 ? { AND: condicionesAND } : {};

        const [total, activos] = await fastify.prisma.$transaction([
          fastify.prisma.activo.count({ where }),
          fastify.prisma.activo.findMany({
            where,
            orderBy: { id: "asc" },
            skip: (page - 1) * limit,
            take: limit,
            select: {
              id: true,
              placa: true,
              codBarras: true,
              nombreInventario: true,
              descripcion: true,
              marca: true,
              serial: true,
              estadoUso: true,
              responsableActual: true,
              dependencia: { select: { nombreDependencia: true } },
            },
          }),
        ]);

        return {
          datos: activos,
          paginacion: {
            pagina: page,
            limite: limit,
            total,
            totalPaginas: Math.ceil(total / limit),
          },
        };
      } catch (error) {
        request.log.error({ err: error }, "Error al consultar los activos");
        return reply.code(500).send({ error: "Error al obtener los activos" });
      }
    },
  );

  //////////////////////////////////////
  // Endpoint para seleccionar un grupo de activos y obtener un resumen de su estado de uso
  //////////////////////////////////////

  fastify.get(
    "/api/activos/resumen",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      try {
        const resumen = await fastify.prisma.activo.groupBy({
          by: ["estadoUso"],
          _count: {
            _all: true,
          },
          orderBy: {
            estadoUso: "asc",
          },
        });

        const porEstadoUso = resumen.map((g) => ({
          estadoUso: g.estadoUso ?? "Desconocido",
          cantidad: g._count._all,
        }));

        const totalActivos = porEstadoUso.reduce(
          (suma, g) => suma + g.cantidad,
          0,
        );

        return { totalActivos, porEstadoUso };
      } catch (error) {
        request.log.error(
          { err: error },
          "Error al obtener el resumen de activos",
        );
        return reply
          .code(500)
          .send({ error: "Error al obtener el resumen de activos" });
      }
    },
  );

  //////////////////////////////////////
  // Endpoint para crear un nuevo activo
  //////////////////////////////////////

  fastify.post(
    "/api/activos",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR", "ADMINISTRADOR"),
      ],
      schema: {
        body: {
          type: "object",
          required: ["codBarras", "placa"],
          additionalProperties: false,
          properties: {
            placa: {
              type: "string",
              minLength: 1,
              maxLength: 100,
            },
            codBarras: {
              type: "string",
              minLength: 1,
              maxLength: 100,
            },
            marca: {
              type: "string",
            },
            serial: {
              type: "string",
            },
            descripcion: {
              type: "string",
            },
            nombreInventario: {
              type: "string",
              maxLength: 150,
            },
          },
        },
      },
    },

    async (request, reply) => {
      try {
        const {
          marca,
          serial,
          descripcion,
          nombreInventario,
          codBarras,
          placa,
        } = request.body;

        //Comprobaremos si ya existe un activo con el mismo código de barras o placa
        const activoExistente = await fastify.prisma.activo.findFirst({
          where: {
            OR: [{ codBarras }, { placa }],
          },
        });

        if (activoExistente) {
          return reply.code(409).send({
            mensaje: "Ya existe un activo con esa placa o código de barras",
          });
        }

        const nuevoActivo = await fastify.prisma.activo.create({
          data: {
            marca,
            serial,
            descripcion,
            nombreInventario,
            codBarras,
            placa,
          },
        });

        return reply.code(201).send(nuevoActivo);
      } catch (error) {
        request.log.error({ err: error }, "Error al crear el activo");

        if (error.code === "P2002") {
          return reply.code(409).send({
            mensaje: "Ya existe un activo con esa placa o código de barras",
          });
        }

        return reply.code(500).send({
          mensaje: "Error interno al crear el activo",
        });
      }
    },
  );

  //////////////////////////////////////
  // Endpoint para leer un activo por su codigo de barras
  //////////////////////////////////////

  fastify.get(
    "/api/activos/barras/:codigo",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      try {
        const { codigo } = request.params;

        const activo = await fastify.prisma.activo.findUnique({
          where: {
            codBarras: codigo,
          },
        });

        if (!activo) {
          return reply.code(404).send({
            error: "Activo no encontrado",
            message: "Codigo de activo no encontrado",
          });
        }

        return reply.code(200).send({
          exito: true,
          message: "Activo encontrado",
          resultado: activo,
        });
      } catch (error) {
        request.log.error(error);
        return reply.code(500).send({
          error: "Error interno del servidor",
          message: error.message,
        });
      }
    },
  );

  fastify.get(
    "/api/activos/:id",
    {
      preHandler: [fastify.authenticate],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          additionalProperties: false,
          properties: {
            id: { type: "integer", minimum: 1 },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;

        const activo = await fastify.prisma.activo.findUnique({
          where: { id },
          include: {
            dependencia: true,
            usuario: {
              select: {
                id: true,
                nombre: true,
                apellido: true,
                correoElectronico: true,
                estado: true,
                rol: {
                  select: {
                    nombre: true,
                  },
                },
              },
            },
            historialActivos: {
              orderBy: { createdAt: "desc" },
              include: {
                usuario: {
                  select: {
                    id: true,
                    nombre: true,
                    apellido: true,
                  },
                },
              },
            },
            mantenimientos: {
              orderBy: { createdAt: "desc" },
              include: {
                tecnico: {
                  select: {
                    id: true,
                    nombre: true,
                    apellido: true,
                  },
                },
              },
            },
            retiros: {
              orderBy: { fechaBaja: "desc" },
              include: {
                usuario: {
                  select: {
                    id: true,
                    nombre: true,
                    apellido: true,
                  },
                },
              },
            },
          },
        });

        if (!activo) {
          return reply.code(404).send({ error: "Activo no encontrado" });
        }

        return { datos: activo };
      } catch (error) {
        request.log.error(
          { err: error },
          "Error al consultar el detalle del activo",
        );
        return reply.code(500).send({ error: "Error al obtener el activo" });
      }
    },
  );
}

module.exports = activosRoutes;
