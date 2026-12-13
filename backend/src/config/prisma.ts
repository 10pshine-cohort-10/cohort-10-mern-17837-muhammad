import { PrismaClient, type Prisma } from '@prisma/client';
import env from './env';

const prismaOptions: Prisma.PrismaClientOptions =
  env.nodeEnv === 'development' ? { log: ['warn', 'error'] } : { log: ['error'] };

/**
 * Shared PrismaClient singleton instance.
 */
const prisma: PrismaClient = new PrismaClient(prismaOptions);

export default prisma;
