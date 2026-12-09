import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@mantine/core';
import { ProtoCategoriesPage } from './ProtoCategoriesPage';
import type { Variant } from './rules';
import { StoreProvider } from './store';

interface Props {
  variant: Variant;
  /** Olena is in a family with Andriy; off: no family, the page as today. */
  inFamily: boolean;
  /** Olena has just joined Andriy's family: the note says what it added and linked. */
  justJoined: boolean;
}

/**
 * F-035 prototype: the Categories page (F-015, F-029) with Family and Mine. The family's categories live in the
 * prototype and keep every change while the story is shown. Olena's set: the default categories are the family's
 * (linked with Andriy's); Piano lessons, English lessons (Andriy has one too) and the private Therapy are only hers, so
 * is the group Car; Games is hidden only for her.
 */
function Screen({ variant, inFamily, justJoined }: Props) {
  // Every variant opens with the same groups open: Income and Education
  localStorage.setItem('pup.categories.open', JSON.stringify(['group-1', 'group-5']));
  return (
    <StoreProvider
      key={`${variant}-${String(inFamily)}-${String(justJoined)}`}
      variant={variant}
      inFamily={inFamily}
      joined={justJoined}
    >
      <Box component="main" p="md">
        <ProtoCategoriesPage />
      </Box>
    </StoreProvider>
  );
}

const meta = {
  title: 'Prototypes/F-035 Family categories',
  component: Screen,
  parameters: { layout: 'fullscreen' },
  args: { variant: 'marked', inFamily: true, justJoined: false },
  argTypes: { variant: { table: { disable: true } } },
} satisfies Meta<typeof Screen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Family is the usual look; a person mark on what is only yours; "Who has it" in the sheet. */
export const MineIsMarked: Story = {
  name: 'Variant 1: Mine is marked',
  args: { variant: 'marked' },
};

/** Each group's tags in two runs, the family's and only yours, each with its own + Add; Share is its own row. */
export const TwoRuns: Story = { name: 'Variant 2: Two runs', args: { variant: 'runs' } };

/** A switch at the top: the family's set or only yours, one at a time. */
export const FamilyMineSwitch: Story = {
  name: 'Variant 3: Family | Mine switch',
  args: { variant: 'switch' },
};

/**
 * The final prototype (owner, 2026-12-09: Variant 2 as it is): each family group's tags in two runs, the family's and
 * only yours, each with its own + Add; Share with family / Make it mine a row of its own in the sheets.
 */
export const Final: Story = { name: 'Final prototype', args: { variant: 'runs' } };
