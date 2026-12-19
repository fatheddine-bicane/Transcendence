import { createTRPCRouter } from '../init';
import { authRouter } from './auth';
import { catalogRouter } from './catalog';
import { counselorsRouter } from './counselors';
import { matchingRouter } from './matching';
import { patientsRouter } from './patients';

export const appRouter = createTRPCRouter({
    auth: authRouter,
    catalog: catalogRouter,
    counselors: counselorsRouter,
    matching: matchingRouter,
    patients: patientsRouter,
});

export type AppRouter = typeof appRouter;
