import { buildApp } from './app.js';
const app = await buildApp();
const port = Number(process.env.PORT ?? 3333);
await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' });
console.log(`Precificador backend (Node) ouvindo em http://localhost:${port}`);
