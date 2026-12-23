async function dependenciasRoutes(fastify) {
  fastify.get(
    "/api/dependencias",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      try {
        const dependencias = await fastify.prisma.dependencia.findMany({
          orderBy: { nombreDependencia: "asc" },
          select: {
            id: true,
            nombreDependencia: true,
            tipoDependencia: true,
            _count: { select: { activos: true } },
          },
        });

        const datos = dependencias.map(({ _count, ...d }) => ({
          ...d,
          totalActivos: _count.activos,
        }));

        return { datos };
      } catch (error) {
        request.log.error(
          { err: error },
          "Error al consultar las dependencias",
        );
        return reply
          .code(500)
          .send({ error: "Error al obtener las dependencias" });
      }
    },
  );
}

module.exports = dependenciasRoutes;
