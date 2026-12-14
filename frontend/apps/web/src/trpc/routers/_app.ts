import { createTRPCRouter } from '../init';
import { authRouter } from './auth';
import { catalogRouter } from './catalog';
import { counselorsRouter } from './counselors';

export const appRouter = createTRPCRouter({
    auth: authRouter,
    catalog: catalogRouter,
    counselors: counselorsRouter,
});

export type AppRouter = typeof appRouter;
