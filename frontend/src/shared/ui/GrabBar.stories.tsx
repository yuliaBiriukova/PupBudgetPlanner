import { Stack, Text, Title, UnstyledButton } from '@mantine/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { FadingScrollArea } from './FadingScrollArea';
import { GrabBar } from './GrabBar';
import grab from './GrabBar.module.css';
import { useHidesRows } from './useHidesRows';

const ROWS = [
  'Groceries',
  'Eating out',
  'Transportation',
  'Bills',
  'Clothing',
  'Gifts',
  'Activities',
  'Books',
  'Spotify',
  'Phone',
  'Delivery',
  'Home supplies',
];

/**
 * A list in a column as on Budget and Transactions (I-052): 180 px of room, rows 44 px as a finger's, more rows than fit, the grab bar in the gap
 * under it. What's under the list moves with it.
 */
function ListInColumn() {
  const block = useRef<HTMLElement>(null);
  const [viewportRef, hides] = useHidesRows();
  const [height, setHeight] = useState<number | null>(null);
  const [moved, setMoved] = useState(false);
  return (
    <Stack gap={24} w={320}>
      <section
        ref={block}
        className={grab.host}
        style={{ display: 'flex', flexDirection: 'column', height: height ?? 180 }}
      >
        <Title order={2} size="h4" mb="xs">
          Where it went
        </Title>
        <FadingScrollArea viewportRef={viewportRef} style={{ flex: 1, minHeight: 0 }}>
          <Stack gap={0}>
            {ROWS.map((row) => (
              // Buttons, as the app's rows: a list that scrolls has something to reach with the keyboard
              <UnstyledButton key={row} mih={44}>
                {row}
              </UnstyledButton>
            ))}
          </Stack>
        </FadingScrollArea>
        {(hides || moved) && (
          <GrabBar
            name="Where it went"
            block={block}
            height={height}
            onResize={(next) => {
              setMoved(true);
              setHeight(next);
            }}
          />
        )}
      </section>
      <Text c="dimmed">What's under the list moves with it.</Text>
    </Stack>
  );
}

const meta = {
  title: 'Shared/GrabBar',
  component: ListInColumn,
} satisfies Meta<typeof ListInColumn>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Dragged it makes the list taller or shorter; a click shows all of it, a second puts it back. */
export const UnderAList: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = await canvas.findByRole('separator', { name: 'Height of Where it went' });
    await expect(bar).toHaveAttribute('aria-valuetext', 'As it was');
    bar.focus();
    await userEvent.keyboard('{Enter}');
    await expect(bar).toHaveAttribute('aria-valuetext', '100% of its rows show');
    await userEvent.keyboard('{Enter}');
    await expect(bar).toHaveAttribute('aria-valuetext', 'As it was');
  },
};
