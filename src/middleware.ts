import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { type NextFetchEvent, type NextRequest, NextResponse } from 'next/server';

import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/request-id';
import { isMockMode } from '@/mocks/mode';

const isPublicRoute = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)', '/api/cron(.*)']);
/** Clerk's own pages make no sense without Clerk: mock mode sends them home. */
const isClerkPage = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)', '/onboarding(.*)']);

/** Passes the request on with a request id (from the caller or new) on the request and the response. */
function withRequestId(request: NextRequest): NextResponse {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  const headers = new Headers(request.headers);
  headers.set(REQUEST_ID_HEADER, requestId);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

const liveMiddleware = clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) await auth.protect();
  return withRequestId(request);
});

/** Live: Clerk protects every page but sign-in, sign-up and the cron routes. Mock mode skips Clerk entirely. */
export default function middleware(request: NextRequest, event: NextFetchEvent) {
  if (!isMockMode()) return liveMiddleware(request, event);
  if (isClerkPage(request)) return NextResponse.redirect(new URL('/', request.url));
  return withRequestId(request);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files unless found in search params.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
