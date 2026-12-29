try { process.loadEnvFile(); } catch { /* sem .env: usa variáveis do ambiente */ }
const { buildApp } = await import('./app.js');
const app = await buildApp();
const port = Number(process.env.PORT ?? 3333);
await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' });
console.log(`Precificador rodando em http://localhost:${port}  (login em http://localhost:${port}/login)`);
