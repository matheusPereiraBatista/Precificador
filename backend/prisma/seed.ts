import { ensureDefaultAdmin } from '../src/lib/auth.js';
import { prisma } from '../src/lib/db.js';
await ensureDefaultAdmin();
console.log('Seed concluído (admin criado se ADMIN_EMAIL/ADMIN_PASSWORD definidos e nenhum admin existia).');
await prisma.$disconnect();
