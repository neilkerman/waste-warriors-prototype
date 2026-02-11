// Minimal Fastify server to serve the static game locally.
// Install:
//   npm i fastify @fastify/static
// Run:
//   node server.js

const path = require("path");
const fastify = require("fastify")({ logger: true });

async function main() {
  await fastify.register(require("@fastify/static"), {
    root: __dirname,
    prefix: "/",
    index: ["index.html"],
  });

  // SPA-like fallback (optional): serve index.html for unknown routes
  fastify.setNotFoundHandler((req, reply) => {
    reply.sendFile("index.html");
  });

  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "0.0.0.0";

  await fastify.listen({ port, host });
}

main().catch((err) => {
  fastify.log.error(err);
  process.exit(1);
});
