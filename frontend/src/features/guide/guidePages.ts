import type { SectionId } from '../../app/shell/sections';

/** The guide's pages, each named by the page of the app it is about (F-041). */
export type GuidePage = Extract<
  SectionId,
  'accounts' | 'transactions' | 'budget' | 'reports' | 'family'
>;

/** What the family sees comes last, and only for someone in a family. */
export function guidePagesFor(inFamily: boolean): readonly GuidePage[] {
  const pages: GuidePage[] = ['accounts', 'transactions', 'budget', 'reports'];
  return inFamily ? [...pages, 'family'] : pages;
}
