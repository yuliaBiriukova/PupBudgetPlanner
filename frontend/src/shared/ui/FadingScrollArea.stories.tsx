import type { Meta, StoryObj } from '@storybook/react-vite';
import { FadingScrollArea } from './FadingScrollArea';

/** A list in a 200 px tall scroll area. */
function List({ rows }: { rows: number }) {
  return (
    <FadingScrollArea autosize mah={200} style={{ width: 320 }}>
      <ul>
        {Array.from({ length: rows }, (_, index) => (
          <li key={index}>Category {index + 1}</li>
        ))}
      </ul>
    </FadingScrollArea>
  );
}

const meta = {
  title: 'Components/Fading scroll area',
  component: List,
  args: { rows: 20 },
} satisfies Meta<typeof List>;

export default meta;

type Story = StoryObj<typeof meta>;

/** More rows than fit (I-004): the edge with rows past it fades. */
export const Scrolls: Story = {};

/** All the rows fit: no fade. */
export const Fits: Story = { args: { rows: 4 } };
