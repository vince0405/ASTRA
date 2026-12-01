import Fastify from 'fastify';
import { buildApp } from './bridge/src/app.js';

const app = buildApp({ logger: true, fastifyFactory: Fastify });
const appReady = app.ready();

export default async function handler(req, res) {
  await appReady;
  app.server.emit('request', req, res);
}
