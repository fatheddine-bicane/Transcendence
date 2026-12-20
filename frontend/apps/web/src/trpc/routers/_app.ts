import { createTRPCRouter } from '../init';
import { appointmentsRouter } from './appointments';
import { authRouter } from './auth';
import { catalogRouter } from './catalog';
import { counselorsRouter } from './counselors';
import { documentsRouter } from './documents';
import { matchingRouter } from './matching';
import { patientsRouter } from './patients';
import { slotsRouter } from './slots';

export const appRouter = createTRPCRouter({
    appointments: appointmentsRouter,
    auth: authRouter,
    catalog: catalogRouter,
    counselors: counselorsRouter,
    documents: documentsRouter,
    matching: matchingRouter,
    patients: patientsRouter,
    slots: slotsRouter,
});

export type AppRouter = typeof appRouter;
