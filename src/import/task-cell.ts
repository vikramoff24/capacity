/**
 * The Assignments "Project / CR / Task" cell → title, url and Azure DevOps id. The link comes from the
 * cell's hyperlink, or else from a URL typed into the text; the id from `…/_workitems/edit/<id>`.
 * The title is the text without the URL; a bare link is titled "Work item <id>".
 */
import { collapseSpaces } from './normalise';

export interface TaskCell {
  title: string | null;
  url: string | null;
  externalId: string | null;
}

const URL_TEXT = /https?:\/\/\S+/gi;
const ADO_WORK_ITEM_ID = /\/_workitems\/edit\/(\d+)/i;

const firstUrl = (text: string): string | null => text.match(URL_TEXT)?.[0] ?? null;

const workItemId = (url: string | null): string | null =>
  url === null ? null : (ADO_WORK_ITEM_ID.exec(url)?.[1] ?? null);

export function readTaskCell(text: string | null, hyperlink: string | null): TaskCell {
  const raw = text ?? '';
  const url = hyperlink ?? firstUrl(raw);
  const externalId = workItemId(url);
  const words = collapseSpaces(raw.replace(URL_TEXT, ''));
  if (words !== '') return { title: words, url, externalId };
  return { title: externalId === null ? null : `Work item ${externalId}`, url, externalId };
}
