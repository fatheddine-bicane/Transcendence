import { createTRPCRouter } from '../init';
import { authRouter } from './auth';
import { catalogRouter } from './catalog';
import { counselorsRouter } from './counselors';
import { matchingRouter } from './matching';

export const appRouter = createTRPCRouter({
    auth: authRouter,
    catalog: catalogRouter,
    counselors: counselorsRouter,
    matching: matchingRouter,
});

export type AppRouter = typeof appRouter;
