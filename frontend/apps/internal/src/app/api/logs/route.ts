import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createLogger } from '@repo/logger/server';
import { clientLogEventSchema, REQUEST_ID_HEADER, resolveRequestId } from '@repo/logger/schema';

export const runtime = 'nodejs';

// TODO(PR2): add rate limiting before public exposure — this route is
// unauthenticated (errors happen before login), so it must only run
// where it is not publicly reachable until then.
const logger = createLogger('internal-client');

const bodySchema = z.array(clientLogEventSchema).max(50);

export async function POST(request: NextRequest) {
    // Server-generated batch id for the response header. Beacon cannot
    // send x-request-id, so per-event ids come from the body below.
    const requestId = globalThis.crypto.randomUUID();

    let events: unknown;
    try {
        events = await request.json();
    } catch {
        return NextResponse.json(
            { error: 'Invalid JSON' },
            { status: 400, headers: { [REQUEST_ID_HEADER]: requestId } },
        );
    }

    const parsed = bodySchema.safeParse(events);
    if (!parsed.success) {
        return NextResponse.json(
            { error: 'Invalid log events' },
            { status: 400, headers: { [REQUEST_ID_HEADER]: requestId } },
        );
    }

    for (const event of parsed.data) {
        const { level, msg, request_id: clientRequestId, ...fields } = event;
        // Honor the validated client id; `service` stays server-stamped.
        const eventRequestId = clientRequestId
            ? resolveRequestId(clientRequestId)
            : requestId;
        const logFields = { ...fields, request_id: eventRequestId };
        if (level === 'error') {
            logger.error(logFields, msg ?? 'Client log');
        } else {
            logger.warn(logFields, msg ?? 'Client log');
        }
    }

    return new NextResponse(null, {
        status: 204,
        headers: { [REQUEST_ID_HEADER]: requestId },
    });
}
