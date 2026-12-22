import { apiFetchAuth, ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';

export async function GET(
    _request: Request,
    { params }: RouteContext<'/api/documents/[id]/download'>,
) {
    const { id } = await params;
    if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
        return new Response(null, { status: 404 });
    }

    // Fetch a fresh signed URL when the image actually loads, even on a long-open page.
    const { data, error } = await apiFetchAuth<{ downloadUrl: string }>(
        `/documents/${id}/download`,
        { cache: 'no-store', caller: 'web.documents.download' },
    );
    if (error) {
        const status =
            error instanceof ApiUnauthorizedError
                ? 401
                : error instanceof ApiRequestError
                  ? error.status
                  : 502;
        return new Response(null, { status });
    }
    return new Response(null, {
        status: 307,
        headers: {
            Location: data.downloadUrl,
            'Cache-Control': 'private, no-store',
            'Referrer-Policy': 'no-referrer',
        },
    });
}
