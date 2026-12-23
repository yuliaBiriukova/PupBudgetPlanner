import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../../app/AppProviders';
import { ShowAll } from './ShowAll';
import { useFirstRows } from './useFirstRows';

function List({ rows, cut, picked }: { rows: number; cut?: boolean; picked?: number }) {
  const { long, all, shown, setAll } = useFirstRows(rows, { cut, picked });
  return (
    <section>
      <h2 id="title">Rows</h2>
      <ul>
        {Array.from({ length: shown }, (_, index) => (
          <li key={index}>{index}</li>
        ))}
      </ul>
      {long && <ShowAll count={rows} all={all} listTitleId="title" onChange={setAll} />}
    </section>
  );
}

describe('ShowAll and useFirstRows (I-057)', () => {
  it('shows 10 rows, all of them after Show all, and brings its line back on screen after Show less', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    const user = userEvent.setup();
    render(<List rows={13} />, { wrapper: AppProviders });
    expect(screen.getAllByRole('listitem')).toHaveLength(10);

    await user.click(screen.getByRole('button', { name: 'Show all 13', description: 'Rows' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(13);
    expect(scrolled).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it.each([
    { what: 'ten rows', props: { rows: 10 }, shown: 10 },
    { what: 'a list that isn’t cut', props: { rows: 13, cut: false }, shown: 13 },
  ])('has no line for $what', ({ props, shown }) => {
    render(<List {...props} />, { wrapper: AppProviders });
    expect(screen.getAllByRole('listitem')).toHaveLength(shown);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens the whole list for a row picked past the 10th, and Show less still folds it', async () => {
    const user = userEvent.setup();
    render(<List rows={13} picked={10} />, { wrapper: AppProviders });
    expect(screen.getAllByRole('listitem')).toHaveLength(13);
    await user.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
  });
});
