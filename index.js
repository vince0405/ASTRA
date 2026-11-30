import Fastify from 'fastify';
import { buildApp } from './bridge/src/app.js';

const app = buildApp({ logger: true, fastifyFactory: Fastify });

app.listen({ port: Number(process.env.PORT || 3000), host: '0.0.0.0' });

export default app;
