import Fastify from 'fastify';
import { buildApp } from './bridge/src/app.js';

const app = buildApp({ logger: true, fastifyFactory: Fastify });

export default app;
