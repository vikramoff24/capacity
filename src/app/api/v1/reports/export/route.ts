import { getDb } from '@/db/client';
import { EXPORT_CONTENT_TYPES, exportFileName, exportParamsSchema, exportReport } from '@/features/reports';
import { AppError, type ErrorCode, HTTP_STATUS, MESSAGES } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/request-id';
import { requireOrg } from '@/server/auth';
import { loadReportsView } from '@/server/reports-loader';

const errorResponse = (code: ErrorCode, message: string, requestId: string) =>
  Response.json(
    { error: { code, message } },
    { status: HTTP_STATUS[code], headers: { [REQUEST_ID_HEADER]: requestId } },
  );

/**
 * `GET /api/v1/reports/export?format=xlsx|csv[&from=&to=&team=]`: the Reports table as a file (canvas
 * "↓ Excel", "↓ CSV"). Same range rules as `GET /api/v1/reports`; PDF is the browser's print stylesheet.
 */
export async function GET(request: Request): Promise<Response> {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  const { orgId, clerkUserId } = await requireOrg();
  const params = exportParamsSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!params.success) {
    return errorResponse(
      'INVALID_INPUT',
      params.error.issues[0]?.message ?? MESSAGES.invalidInput,
      requestId,
    );
  }
  const { format, ...range } = params.data;
  try {
    const view = await loadReportsView({ db: getDb(), orgId, clerkUserId }, range);
    const file = await exportReport(view, format);
    return new Response(new Uint8Array(file), {
      headers: {
        'Content-Type': EXPORT_CONTENT_TYPES[format],
        'Content-Disposition': `attachment; filename="${exportFileName(view, format)}"`,
        [REQUEST_ID_HEADER]: requestId,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return errorResponse(error.code, error.message, requestId);
    logger.child({ requestId, orgId }).error('report.export.failed', { error });
    return errorResponse('UNEXPECTED', MESSAGES.unexpected, requestId);
  }
}
