import { createTRPCRouter } from '../init';
import { authRouter } from './auth';
import { permissionsRouter } from './permissions';
import { rolesRouter } from './roles';
import { usersRouter } from './users';

export const appRouter = createTRPCRouter({
    auth: authRouter,
    permissions: permissionsRouter,
    roles: rolesRouter,
    users: usersRouter,
});

export type AppRouter = typeof appRouter;
