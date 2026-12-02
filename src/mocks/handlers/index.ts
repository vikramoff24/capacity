import type { HttpHandler } from 'msw';

import { leaveHandler } from './leave';
import { overviewHandler } from './overview';
import { peopleHandler } from './people';
import { reportsHandler } from './reports';
import { settingsHandler } from './settings';
import { timelineHandler } from './timeline';
import type { HandlerOptions } from './view-handler';
import { workItemsHandler } from './work-items';

export type { HandlerOptions } from './view-handler';

const VIEW_HANDLERS = [
  overviewHandler,
  timelineHandler,
  peopleHandler,
  workItemsHandler,
  leaveHandler,
  reportsHandler,
  settingsHandler,
];

/** One MSW handler per `GET /api/v1/*` read route, answering under the current mock scenario. */
export const createHandlers = (options: HandlerOptions): HttpHandler[] =>
  VIEW_HANDLERS.map((handler) => handler(options));
