const { z } = require("zod");
const { hashPassword } = require("../utils/password");

const crearUsuarioSchema = z.object({
  nombre: z.string().trim().min(1).max(150),
  apellido: z.string().trim().min(1).max(150),
  correo: z.email().transform((v) => v.trim().toLowerCase()),
  contrasena: z.string().min(10),
  rol: z.enum(["SUPER_ADMINISTRADOR", "ADMINISTRADOR", "USUARIO_NORMAL"]),
  direccion: z.string().trim().optional(),
});

async function usuariosRoutes(fastify) {
  fastify.post(
    "/",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR"),
      ],
    },
    async (request, reply) => {
      const datos = crearUsuarioSchema.safeParse(request.body);
      if (!datos.success) {
        return reply.code(400).send({ error: "Datos de usuario inválidos" });
      }
      const { nombre, apellido, correo, contrasena, rol, direccion } =
        datos.data;

      const existente = await fastify.prisma.usuario.findUnique({
        where: { correoElectronico: correo },
      });
      if (existente) {
        return reply
          .code(409)
          .send({ error: "Ya existe un usuario con ese correo" });
      }

      const rolDb = await fastify.prisma.rol.findUnique({
        where: { nombre: rol },
      });
      if (!rolDb) {
        return reply.code(400).send({ error: "El rol no existe" });
      }

      const nuevo = await fastify.prisma.usuario.create({
        data: {
          idRol: rolDb.id,
          nombre,
          apellido,
          correoElectronico: correo,
          direccion,
          contrasena: await hashPassword(contrasena),
          estado: "ACTIVO",
        },
        select: {
          id: true,
          nombre: true,
          apellido: true,
          correoElectronico: true,
          estado: true,
        },
      });

      return reply.code(201).send({ usuario: { ...nuevo, rol } });
    },
  );

  fastify.get(
    "/",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR"),
      ],
    },
    async (request, reply) => {
      try {
        const usuarios = await fastify.prisma.usuario.findMany({
          orderBy: { id: "asc" },
          select: {
            id: true,
            nombre: true,
            apellido: true,
            correoElectronico: true,
            estado: true,
            createdAt: true,
            rol: { select: { nombre: true } },
          },
        });

        return {
          datos: usuarios.map(({ rol, ...u }) => ({ ...u, rol: rol.nombre })),
        };
      } catch (error) {
        request.log.error({ err: error }, "Error al listar usuarios");
        return reply.code(500).send({ error: "Error al obtener los usuarios" });
      }
    },
  );

  fastify.patch(
    "/:id/estado",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR"),
      ],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "integer", minimum: 1 } },
        },
        body: {
          type: "object",
          required: ["estado"],
          additionalProperties: false,
          properties: {
            estado: { type: "string", enum: ["ACTIVO", "INACTIVO"] },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { estado } = request.body;

        if (id === request.user.id) {
          return reply
            .code(400)
            .send({ error: "No puedes cambiar tu propio estado" });
        }

        const usuario = await fastify.prisma.usuario.findUnique({
          where: { id },
          select: { id: true },
        });
        if (!usuario) {
          return reply.code(404).send({ error: "Usuario no encontrado" });
        }

        await fastify.prisma.usuario.update({
          where: { id },
          data: { estado },
        });
        return { mensaje: "Estado actualizado" };
      } catch (error) {
        request.log.error({ err: error }, "Error al cambiar el estado");
        return reply
          .code(500)
          .send({ error: "Error al actualizar el usuario" });
      }
    },
  );

  // RESTABLECER CONTRASEÑA
  fastify.patch(
    "/:id/contrasena",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR"),
      ],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "integer", minimum: 1 } },
        },
      },
    },
    async (request, reply) => {
      try {
        const datos = z
          .object({ contrasena: z.string().min(10) })
          .safeParse(request.body);
        if (!datos.success) {
          return reply
            .code(400)
            .send({ error: "La contraseña debe tener al menos 10 caracteres" });
        }

        const usuario = await fastify.prisma.usuario.findUnique({
          where: { id: request.params.id },
          select: { id: true },
        });
        if (!usuario) {
          return reply.code(404).send({ error: "Usuario no encontrado" });
        }

        await fastify.prisma.usuario.update({
          where: { id: usuario.id },
          data: { contrasena: await hashPassword(datos.data.contrasena) },
        });
        return { mensaje: "Contraseña actualizada" };
      } catch (error) {
        request.log.error({ err: error }, "Error al restablecer la contraseña");
        return reply
          .code(500)
          .send({ error: "Error al actualizar la contraseña" });
      }
    },
  );

  // CAMBIAR ROL DE UN USUARIO
  fastify.patch(
    "/:id/rol",
    {
      preHandler: [
        fastify.authenticate,
        fastify.authorizeRoles("SUPER_ADMINISTRADOR"),
      ],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "integer", minimum: 1 },
          },
        },
        body: {
          type: "object",
          required: ["rol"],
          additionalProperties: false,
          properties: {
            rol: {
              type: "string",
              enum: ["SUPER_ADMINISTRADOR", "ADMINISTRADOR", "USUARIO_NORMAL"],
            },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const id = request.params.id;
        const { rol } = request.body;

        // Evitar que el superadministrador cambie su propio rol.
        if (id === request.user.id) {
          return reply.code(400).send({
            error: "No puedes cambiar tu propio rol",
          });
        }

        // Comprobar que el usuario exista.
        const usuario = await fastify.prisma.usuario.findUnique({
          where: { id },
          select: {
            id: true,
            rol: { select: { nombre: true } },
          },
        });

        if (!usuario) {
          return reply.code(404).send({
            error: "Usuario no encontrado",
          });
        }

        // Comprobar que el nuevo rol exista.
        const rolDb = await fastify.prisma.rol.findUnique({
          where: { nombre: rol },
        });

        if (!rolDb) {
          return reply.code(400).send({
            error: "El rol seleccionado no existe",
          });
        }

        // Evitar que el sistema se quede sin superadministradores.
        if (
          usuario.rol.nombre === "SUPER_ADMINISTRADOR" &&
          rol !== "SUPER_ADMINISTRADOR"
        ) {
          const cantidadSuperAdministradores =
            await fastify.prisma.usuario.count({
              where: {
                rol: {
                  nombre: "SUPER_ADMINISTRADOR",
                },
              },
            });

          if (cantidadSuperAdministradores <= 1) {
            return reply.code(400).send({
              error: "No puedes quitar el rol al último superadministrador",
            });
          }
        }

        await fastify.prisma.usuario.update({
          where: { id },
          data: {
            idRol: rolDb.id,
          },
        });

        return {
          mensaje: "Rol actualizado correctamente",
          rol,
        };
      } catch (error) {
        request.log.error(
          { err: error },
          "Error al cambiar el rol del usuario",
        );

        return reply.code(500).send({
          error: "Error al actualizar el rol del usuario",
        });
      }
    },
  );
}

module.exports = usuariosRoutes;
