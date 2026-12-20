import { createTRPCRouter } from '../init';
import { authRouter } from './auth';
import { counselorsRouter } from './counselors';
import { documentsRouter } from './documents';
import { permissionsRouter } from './permissions';
import { rolesRouter } from './roles';
import { usersRouter } from './users';

export const appRouter = createTRPCRouter({
    auth: authRouter,
    counselors: counselorsRouter,
    documents: documentsRouter,
    permissions: permissionsRouter,
    roles: rolesRouter,
    users: usersRouter,
});

export type AppRouter = typeof appRouter;
