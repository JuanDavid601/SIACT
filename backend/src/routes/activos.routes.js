const { Schema } = require("zod/v3");
const { IDS_CATEGORIAS, condicionCategoria } = require("../utils/categorias");
const { properties, minLength, maxLength } = require("zod");
const { minimum } = require("zod/mini");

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
            dependencia: { type: "integer", minimum: 1 }, // NUEVO
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const { page, limit, q, categoria, dependencia } = request.query; // NUEVO: dependencia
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

        // NUEVO: filtra por la dependencia elegida en la pantalla Dependencias
        if (dependencia) {
          condicionesAND.push({ idDependencia: dependencia });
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
        const prisma = fastify.prisma;

        // 1. Consultas generales y agrupaciones.
        const [
          totalActivos,
          totalBajas,
          resumenUso,
          resumenEstado,
          resumenDependencias,
          fechasIngreso,
        ] = await Promise.all([
          prisma.activo.count(),

          prisma.activo.count({
            where: { estado: "BAJA" },
          }),

          prisma.activo.groupBy({
            by: ["estadoUso"],
            _count: { _all: true },
            orderBy: { estadoUso: "asc" },
          }),

          prisma.activo.groupBy({
            by: ["estado"],
            _count: { _all: true },
            orderBy: { estado: "asc" },
          }),

          prisma.activo.groupBy({
            by: ["idDependencia"],
            _count: { _all: true },
          }),

          prisma.activo.findMany({
            where: { fechaIngresoBien: { not: null } },
            select: { fechaIngresoBien: true },
          }),
        ]);

        // 2. Estado de uso.
        const porEstadoUso = resumenUso.map((g) => ({
          estadoUso: g.estadoUso ?? "Desconocido",
          cantidad: g._count._all,
        }));

        // 3. Estado administrativo.
        const porEstado = resumenEstado.map((g) => ({
          estado: g.estado ?? "Sin estado",
          cantidad: g._count._all,
        }));

        const activosVigentes = totalActivos - totalBajas;

        // 4. Activos por dependencia.
        const idsDependencias = resumenDependencias
          .map((g) => g.idDependencia)
          .filter((id) => id !== null);

        const dependencias = idsDependencias.length
          ? await prisma.dependencia.findMany({
              where: { id: { in: idsDependencias } },
              select: {
                id: true,
                nombreDependencia: true,
              },
            })
          : [];

        const nombresDependencias = new Map(
          dependencias.map((d) => [d.id, d.nombreDependencia]),
        );

        const porDependencia = resumenDependencias
          .map((g) => ({
            idDependencia: g.idDependencia,
            nombreDependencia:
              g.idDependencia === null
                ? "Sin dependencia"
                : (nombresDependencias.get(g.idDependencia) ??
                  "Dependencia no encontrada"),
            cantidad: g._count._all,
          }))
          .sort((a, b) => b.cantidad - a.cantidad);

        // 5. Activos por categoría.
        const porCategoria = await Promise.all(
          IDS_CATEGORIAS.map(async (categoria) => ({
            categoria,
            cantidad: await prisma.activo.count({
              where: condicionCategoria(categoria),
            }),
          })),
        );

        porCategoria.sort((a, b) => b.cantidad - a.cantidad);

        // 6. Evolución de ingresos por mes.
        const agrupacionMeses = new Map();

        for (const activo of fechasIngreso) {
          const fecha = activo.fechaIngresoBien;
          const anio = fecha.getUTCFullYear();
          const mes = String(fecha.getUTCMonth() + 1).padStart(2, "0");
          const periodo = `${anio}-${mes}`;

          agrupacionMeses.set(periodo, (agrupacionMeses.get(periodo) ?? 0) + 1);
        }

        const porMesIngreso = [...agrupacionMeses.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([periodo, cantidad]) => ({
            periodo,
            cantidad,
          }));

        return {
          totalActivos,
          activosVigentes,
          totalBajas,
          porEstadoUso,
          porEstado,
          porDependencia,
          porCategoria,
          porMesIngreso,
        };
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
          required: ["codBarras", "placa", "nombreInventario"],
          additionalProperties: false,
          properties: {
            placa: { type: "string", minLength: 1, maxLength: 100 },
            codBarras: { type: "string", minLength: 1, maxLength: 100 },
            nombreInventario: { type: "string", minLength: 1, maxLength: 150 },
            marca: { type: "string", maxLength: 150 },
            serial: { type: "string", maxLength: 150 },
            descripcion: { type: "string", maxLength: 2000 },
            responsableActual: { type: "string", maxLength: 150 },
            estadoUso: {
              type: "string",
              enum: [
                "BUENO",
                "REGULAR",
                "MALO",
                "DEFECTUOSO",
                "OBSOLETO",
                "INSERVIBLE",
              ],
            },
            idDependencia: { type: "integer", minimum: 1 },
            // ---- campos nuevos ----
            nombreTercero: { type: "string", maxLength: 200 },
            terceroType: {
              type: "string",
              enum: ["JURIDICO", "ENTIDADES", "EMPLEADO", "NATURAL"],
            },
            fechaIngresoBien: {
              type: "string",
              pattern: "^\\d{4}-\\d{2}-\\d{2}$",
            },
            fechaEntrada: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
            fechaActivacion: {
              type: "string",
              pattern: "^\\d{4}-\\d{2}-\\d{2}$",
            },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const {
          codBarras,
          placa,
          fechaIngresoBien,
          fechaEntrada,
          fechaActivacion,
          ...resto
        } = request.body;

        const aFecha = (valor) =>
          valor ? new Date(`${valor}T00:00:00`) : undefined;
        const fechas = {
          fechaIngresoBien: aFecha(fechaIngresoBien),
          fechaEntrada: aFecha(fechaEntrada),
          fechaActivacion: aFecha(fechaActivacion),
        };
        if (Object.values(fechas).some((f) => f && Number.isNaN(f.getTime()))) {
          return reply
            .code(400)
            .send({ error: "Alguna de las fechas no es válida" });
        }

        const existente = await fastify.prisma.activo.findFirst({
          where: { OR: [{ codBarras }, { placa }] },
          select: { id: true },
        });
        if (existente) {
          return reply.code(409).send({
            error: "Ya existe un activo con esa placa o código de barras",
          });
        }

        const nuevo = await fastify.prisma.$transaction(async (tx) => {
          const activo = await tx.activo.create({
            data: { ...resto, codBarras, placa, ...fechas, estado: "AXI_DEP" },
          });
          await tx.historialActivo.create({
            data: {
              idActivo: activo.id,
              usuariosId: request.user.id,
              tipoEvento: "REGISTRO",
              detalles: "Activo registrado en SIACT",
            },
          });
          return activo;
        });

        return reply.code(201).send(nuevo);
      } catch (error) {
        request.log.error({ err: error }, "Error al crear el activo");

        if (error.code === "P2002") {
          return reply.code(409).send({
            error: "Ya existe un activo con esa placa o código de barras",
          });
        }
        if (error.code === "P2003") {
          return reply
            .code(400)
            .send({ error: "La dependencia indicada no existe" });
        }
        return reply
          .code(500)
          .send({ error: "Error interno al crear el activo" });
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

  fastify.put(
    "/api/activos/:id",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR", "ADMINISTRADOR"),
      ],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          additionalProperties: false,
          properties: {
            id: { type: "integer", minimum: 1 },
          },
        },
        body: {
          type: "object",
          required: ["placa", "codBarras", "nombreInventario"],
          additionalProperties: false,
          properties: {
            placa: { type: "string", minLength: 1, maxLength: 100 },
            codBarras: { type: "string", minLength: 1, maxLength: 100 },
            nombreInventario: { type: "string", minLength: 1, maxLength: 150 },
            marca: { type: "string", nullable: true, maxLength: 150 },
            serial: { type: "string", nullable: true, maxLength: 150 },
            descripcion: { type: "string", nullable: true, maxLength: 2000 },
            responsableActual: {
              type: "string",
              nullable: true,
              maxLength: 150,
            },
            estadoUso: {
              type: "string",
              nullable: true,
              enum: [
                "BUENO",
                "REGULAR",
                "MALO",
                "DEFECTUOSO",
                "OBSOLETO",
                "INSERVIBLE",
              ],
            },
            idDependencia: { type: "integer", nullable: true, minimum: 1 },
            nombreTercero: { type: "string", nullable: true, maxLength: 200 },
            terceroType: {
              type: "string",
              nullable: true,
              enum: ["JURIDICO", "ENTIDADES", "EMPLEADO", "NATURAL"],
            },
            fechaIngresoBien: {
              type: "string",
              nullable: true,
              pattern: "^\\d{4}-\\d{2}-\\d{2}$",
            },
            fechaEntrada: {
              type: "string",
              nullable: true,
              pattern: "^\\d{4}-\\d{2}-\\d{2}$",
            },
            fechaActivacion: {
              type: "string",
              nullable: true,
              pattern: "^\\d{4}-\\d{2}-\\d{2}$",
            },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const id = request.params.id;
        const cuerpo = request.body;

        const existente = await fastify.prisma.activo.findUnique({
          where: { id },
        });

        if (!existente) {
          return reply.code(404).send({ error: "Activo no encontrado" });
        }

        const placa = cuerpo.placa.trim();
        const codBarras = cuerpo.codBarras.trim();
        const nombreInventario = cuerpo.nombreInventario.trim();

        if (!placa || !codBarras || !nombreInventario) {
          return reply.code(400).send({
            error: "La placa, el código de barras y el nombre son obligatorios",
          });
        }

        // Validar que no pertenezcan a otro activo.
        const duplicado = await fastify.prisma.activo.findFirst({
          where: {
            id: { not: id },
            OR: [{ placa }, { codBarras }],
          },
          select: { id: true },
        });

        if (duplicado) {
          return reply.code(409).send({
            error: "Ya existe otro activo con esa placa o código de barras",
          });
        }

        const convertirFecha = (valor) => {
          if (!valor) return null;

          const fecha = new Date(`${valor}T00:00:00.000Z`);

          if (
            Number.isNaN(fecha.getTime()) ||
            fecha.toISOString().slice(0, 10) !== valor
          ) {
            return undefined;
          }

          return fecha;
        };

        const fechas = {
          fechaIngresoBien: convertirFecha(cuerpo.fechaIngresoBien),
          fechaEntrada: convertirFecha(cuerpo.fechaEntrada),
          fechaActivacion: convertirFecha(cuerpo.fechaActivacion),
        };

        if (Object.values(fechas).some((fecha) => fecha === undefined)) {
          return reply.code(400).send({
            error: "Alguna de las fechas no es válida",
          });
        }

        const textoONull = (valor) => {
          if (valor === undefined || valor === null) return null;
          const limpio = valor.trim();
          return limpio || null;
        };

        const datosActualizar = {
          placa,
          codBarras,
          nombreInventario,
          marca: textoONull(cuerpo.marca),
          serial: textoONull(cuerpo.serial),
          descripcion: textoONull(cuerpo.descripcion),
          responsableActual: textoONull(cuerpo.responsableActual),
          estadoUso: textoONull(cuerpo.estadoUso),
          idDependencia: cuerpo.idDependencia ?? null,
          nombreTercero: textoONull(cuerpo.nombreTercero),
          terceroType: textoONull(cuerpo.terceroType),
          ...fechas,
        };

        const campos = Object.keys(datosActualizar);

        const cambios = campos.filter((campo) => {
          const anterior = existente[campo];
          const nuevo = datosActualizar[campo];

          if (anterior instanceof Date && nuevo instanceof Date) {
            return anterior.getTime() !== nuevo.getTime();
          }

          if (anterior instanceof Date || nuevo instanceof Date) {
            if (!anterior || !nuevo) return anterior !== nuevo;
            return anterior.getTime() !== nuevo.getTime();
          }

          return anterior !== nuevo;
        });

        const actualizado = await fastify.prisma.$transaction(async (tx) => {
          const activo = await tx.activo.update({
            where: { id },
            data: datosActualizar,
          });

          if (cambios.length > 0) {
            await tx.historialActivo.create({
              data: {
                idActivo: id,
                usuariosId: request.user.id,
                tipoEvento: "MODIFICACION",
                detalles: `Se modificaron los siguientes campos: ${cambios.join(", ")}`,
              },
            });
          }

          return activo;
        });

        return reply.code(200).send(actualizado);
      } catch (error) {
        request.log.error({ err: error }, "Error al actualizar el activo");

        if (error.code === "P2002") {
          return reply.code(409).send({
            error: "Ya existe otro activo con esa placa o código de barras",
          });
        }

        if (error.code === "P2003") {
          return reply.code(400).send({
            error: "La dependencia indicada no existe",
          });
        }

        return reply.code(500).send({
          error: "Error interno al actualizar el activo",
        });
      }
    },
  );

  fastify.post(
    "/api/activos/:id/retiro",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR", "ADMINISTRADOR"),
      ],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          additionalProperties: false,
          properties: {
            id: { type: "integer", minimum: 1 },
          },
        },
        body: {
          type: "object",
          required: ["motivo", "fechaBaja"],
          additionalProperties: false,
          properties: {
            numeroResolucion: {
              type: "string",
              nullable: true,
              maxLength: 150,
            },
            motivo: {
              type: "string",
              minLength: 1,
              maxLength: 2000,
            },
            fechaBaja: {
              type: "string",
              pattern: "^\\d{4}-\\d{2}-\\d{2}$",
            },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const id = request.params.id;
        const { numeroResolucion, motivo, fechaBaja } = request.body;

        const fecha = new Date(`${fechaBaja}T00:00:00.000Z`);

        if (
          Number.isNaN(fecha.getTime()) ||
          fecha.toISOString().slice(0, 10) !== fechaBaja
        ) {
          return reply.code(400).send({
            error: "La fecha de baja no es válida",
          });
        }

        const motivoLimpio = motivo.trim();

        if (!motivoLimpio) {
          return reply.code(400).send({
            error: "El motivo de la baja es obligatorio",
          });
        }

        const retiro = await fastify.prisma.$transaction(async (tx) => {
          const activo = await tx.activo.findUnique({
            where: { id },
          });

          if (!activo) {
            const error = new Error("ACTIVO_NO_ENCONTRADO");
            throw error;
          }

          if (activo.estado === "BAJA") {
            const error = new Error("ACTIVO_YA_DADO_DE_BAJA");
            throw error;
          }

          const nuevoRetiro = await tx.retiro.create({
            data: {
              idActivo: id,
              usuariosId: request.user.id,
              numeroResolucion: numeroResolucion?.trim() || null,
              motivo: motivoLimpio,
              fechaBaja: fecha,
            },
          });

          await tx.activo.update({
            where: { id },
            data: { estado: "BAJA" },
          });

          await tx.historialActivo.create({
            data: {
              idActivo: id,
              usuariosId: request.user.id,
              tipoEvento: "BAJA",
              detalles: `Activo dado de baja. Motivo: ${motivoLimpio}. Resolución: ${numeroResolucion?.trim() || "No indicada"}.`,
            },
          });

          return nuevoRetiro;
        });

        return reply.code(201).send({
          mensaje: "Activo dado de baja correctamente",
          datos: retiro,
        });
      } catch (error) {
        if (error.message === "ACTIVO_NO_ENCONTRADO") {
          return reply.code(404).send({
            error: "Activo no encontrado",
          });
        }

        if (error.message === "ACTIVO_YA_DADO_DE_BAJA") {
          return reply.code(409).send({
            error: "Este activo ya se encuentra dado de baja",
          });
        }

        request.log.error({ err: error }, "Error al dar de baja el activo");

        return reply.code(500).send({
          error: "Error interno al dar de baja el activo",
        });
      }
    },
  );
}

module.exports = activosRoutes;
