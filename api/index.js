import { buildApp } from '../bridge/src/app.js';

const app = buildApp({ logger: true });

export default async function handler(req, res) {
  await app.ready();
  app.server.emit('request', req, res);
}
