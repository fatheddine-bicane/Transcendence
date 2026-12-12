import { createTRPCRouter } from '../init';
import { authRouter } from './auth';
import { permissionsRouter } from './permissions';
import { rolesRouter } from './roles';

export const appRouter = createTRPCRouter({
    auth: authRouter,
    permissions: permissionsRouter,
    roles: rolesRouter,
});

export type AppRouter = typeof appRouter;
