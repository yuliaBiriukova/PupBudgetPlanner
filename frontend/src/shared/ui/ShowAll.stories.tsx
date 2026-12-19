import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ShowAll } from './ShowAll';
import { useFirstRows } from './useFirstRows';

/** A list of categories cut at its first 10 rows. */
function List({ rows }: { rows: number }) {
  const titleId = useId();
  const { long, all, shown, setAll } = useFirstRows(rows);
  return (
    <section aria-labelledby={titleId} style={{ width: 320 }}>
      <h2 id={titleId}>Categories</h2>
      <ul>
        {Array.from({ length: shown }, (_, index) => (
          <li key={index}>Category {index + 1}</li>
        ))}
      </ul>
      {long && <ShowAll count={rows} all={all} listTitleId={titleId} onChange={setAll} />}
    </section>
  );
}

const meta = {
  title: 'Components/Show all',
  component: List,
  args: { rows: 13 },
} satisfies Meta<typeof List>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Thirteen rows: the first 10, and *Show all 13* under them (I-057). */
export const Long: Story = {};

/** All of them shown, with *Show less*. */
export const Opened: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Show all 13' }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(13);
    await expect(canvas.getByRole('button', { name: 'Show less' })).toBeVisible();
  },
};

/** Ten rows or fewer show whole, with no line. */
export const Short: Story = { args: { rows: 10 } };
