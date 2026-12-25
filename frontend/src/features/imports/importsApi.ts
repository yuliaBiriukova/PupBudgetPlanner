import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import type { components } from '../../shared/api/schema';
import { budgetKey } from '../budget/budgetApi';
import { categoriesQuery } from '../categories/categoriesApi';
import { reportsKey } from '../reports/reportsApi';

type Schemas = components['schemas'];

/** The largest file the API reads (`WorkbookReader.MaxBytes`); a bigger one isn't even sent. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

/** An import the person has (F-040); the API may send its numbers as text. */
export interface ImportItem {
  id: string;
  fileName: string;
  years: number[];
  entries: number;
  createdAt: string;
}

export interface CurrencySum {
  currency: string;
  amount: number;
}

export interface PreviewMonth {
  month: number;
  income: CurrencySum[];
  expenses: CurrencySum[];
}

export interface PreviewYear {
  year: number;
  months: PreviewMonth[];
  income: CurrencySum[];
  expenses: CurrencySum[];
}

export type MissingCategory = Schemas['MissingCategory'];

export interface SkippedCell {
  year: number;
  month: number;
  category: string;
  value: string;
  reason: Schemas['SkipReason'];
}

export interface MonthByHand {
  year: number;
  month: number;
  transactions: number;
}

/** What the file would bring in, before anything is saved. */
export interface ImportPreview {
  years: PreviewYear[];
  entries: number;
  matched: number;
  missing: MissingCategory[];
  skipped: SkippedCell[];
  byHand: MonthByHand[];
}

export interface ImportProblem {
  kind: Schemas['ImportProblemKind'];
  sheet?: string | null;
  row?: number | null;
  value?: string | null;
  years?: number[] | null;
  /** The first cell left out, when all of them were. */
  skipped?: SkippedCell | null;
}

/** Where a missing category goes: one of the person's, or a new one (null). */
export interface CategoryChoice {
  group: string;
  category: string;
  categoryId: string | null;
}

/** The API said what is wrong with the file; any other failure is a plain error. */
export class ImportRefused extends Error {
  readonly problem: ImportProblem;

  constructor(problem: ImportProblem) {
    super(`The file can’t be imported: ${problem.kind}`);
    this.name = 'ImportRefused';
    this.problem = problem;
  }
}

const toSums = (sums: Schemas['CurrencySum'][]): CurrencySum[] =>
  sums.map((sum) => ({ currency: sum.currency, amount: Number(sum.amount) }));

const toItem = (item: Schemas['ImportItem']): ImportItem => ({
  ...item,
  years: item.years.map(Number),
  entries: Number(item.entries),
});

const toSkipped = (cell: Schemas['SkippedCell']): SkippedCell => ({
  year: Number(cell.year),
  month: Number(cell.month),
  category: cell.category,
  value: cell.value,
  reason: cell.reason,
});

const toPreview = (data: Schemas['ImportPreview']): ImportPreview => ({
  years: data.years.map((year) => ({
    year: Number(year.year),
    months: year.months.map((month) => ({
      month: Number(month.month),
      income: toSums(month.income),
      expenses: toSums(month.expenses),
    })),
    income: toSums(year.income),
    expenses: toSums(year.expenses),
  })),
  entries: Number(data.entries),
  matched: Number(data.matched),
  missing: data.missing,
  skipped: data.skipped.map(toSkipped),
  byHand: data.byHand.map((month) => ({
    year: Number(month.year),
    month: Number(month.month),
    transactions: Number(month.transactions),
  })),
});

/** The refusal in a 400's body; a 400 of another kind (none is expected) is a plain error. */
function failure(error: unknown, status: number): Error {
  const problem = (error as Partial<Schemas['ImportProblemDetails']> | undefined)?.problem;
  return problem
    ? new ImportRefused({
        ...problem,
        row: problem.row == null ? null : Number(problem.row),
        years: problem.years?.map(Number),
        skipped: problem.skipped && toSkipped(problem.skipped),
      })
    : new Error(`The import failed: ${String(status)}`);
}

/** The file goes as a form, which the generated types can't describe. */
function formOf(file: File, choices?: CategoryChoice[]) {
  const form = new FormData();
  form.append('file', file, file.name);
  if (choices) form.append('choices', JSON.stringify(choices));
  return { body: {}, bodySerializer: () => form };
}

export const importsQuery = queryOptions({
  queryKey: ['imports'],
  queryFn: async ({ signal }): Promise<ImportItem[]> => {
    const { data, response } = await apiClient.GET('/api/imports', { signal });
    if (!response.ok || !data)
      throw new Error(`Couldn’t load the imports: ${String(response.status)}`);
    return data.map(toItem);
  },
});

/** The template with the person's categories, saved by the browser like any download. */
export function useDownloadTemplate() {
  return useMutation({
    mutationFn: async () => {
      const { data, response } = await apiClient.GET('/api/imports/template', { parseAs: 'blob' });
      if (!response.ok || !data)
        throw new Error(`Couldn’t get the template: ${String(response.status)}`);
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Pup Budget template.xlsx';
      link.click();
      // The browser has started reading it by the next turn
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 0);
    },
  });
}

/**
 * Reads the file and says what it would bring in; nothing is saved. It gives back the file as it was read: a browser
 * refuses to send one that was changed on the disk since, and what is imported is what the person has compared.
 */
export function usePreviewImport() {
  return useMutation({
    mutationFn: async (selected: File): Promise<{ file: File; preview: ImportPreview }> => {
      if (selected.size > MAX_FILE_BYTES) throw new ImportRefused({ kind: 'TooBig' });
      const file = new File([await selected.arrayBuffer()], selected.name);
      const { data, error, response } = await apiClient.POST('/api/imports/preview', formOf(file));
      if (!response.ok || !data) throw failure(error, response.status);
      return { file, preview: toPreview(data) };
    },
  });
}

/** What an import or its removal changes: the reports, and the categories with their counts. */
function useImportsChanged() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [importsQuery.queryKey, reportsKey, categoriesQuery.queryKey, budgetKey].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export function useSaveImport() {
  const changed = useImportsChanged();
  return useMutation({
    mutationFn: async ({ file, choices }: { file: File; choices: CategoryChoice[] }) => {
      const { data, error, response } = await apiClient.POST('/api/imports', formOf(file, choices));
      if (!response.ok || !data) throw failure(error, response.status);
      return toItem(data);
    },
    onSuccess: changed,
  });
}

/** `onRemoved` runs before the list is fetched again: the import's row is gone after it. */
export function useRemoveImport(onRemoved: () => void) {
  const changed = useImportsChanged();
  return useMutation({
    mutationFn: async (id: string) => {
      const { response } = await apiClient.DELETE('/api/imports/{id}', {
        params: { path: { id } },
      });
      // Not found: another tab removed it already
      if (!response.ok && response.status !== 404)
        throw new Error(`Couldn’t remove the import: ${String(response.status)}`);
    },
    onSuccess: () => {
      onRemoved();
      return changed();
    },
  });
}
