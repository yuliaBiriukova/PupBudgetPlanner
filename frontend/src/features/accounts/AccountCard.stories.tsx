import { SimpleGrid } from '@mantine/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';
import { AccountCard, AddCard } from './AccountCard';
import { CARD_STYLES } from './accountsApi';

const meta = {
  title: 'Accounts/Account card',
  component: AccountCard,
  args: {
    name: 'Mono black',
    meta: 'Monobank',
    balance: 48211,
    currency: 'UAH',
    cardStyle: 'Solid',
    onClick: fn(),
  },
} satisfies Meta<typeof AccountCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Solid: Story = {};

/** A debt: a true minus, in red that reads on the card. */
export const SolidDebt: Story = { args: { name: 'Mono credit', balance: -4312 } };

export const SolidDark: Story = { globals: { colorScheme: 'dark' } };

/** Every style, light and a debt, as the page shows them side by side. */
function AllStyles() {
  return (
    <SimpleGrid cols={2} spacing={14}>
      {CARD_STYLES.flatMap((style) => [
        <AccountCard
          key={style}
          name={`${style} card`}
          meta="PrivatBank"
          balance={12784}
          currency="UAH"
          cardStyle={style}
        />,
        <AccountCard
          key={`${style}-debt`}
          name="A long name takes up to two lines on the card and then ends in an ellipsis"
          code="USD"
          balance={-1240}
          currency="USD"
          cardStyle={style}
        />,
      ])}
      <AddCard label="Add UAH account" onClick={fn()} />
    </SimpleGrid>
  );
}

export const Styles: Story = { render: () => <AllStyles /> };

export const StylesDark: Story = {
  render: () => <AllStyles />,
  globals: { colorScheme: 'dark' },
};

/** The split edge on every style (F-018, variant 9): the column on the right adds a transaction from the account. */
function WithEdges() {
  return (
    <SimpleGrid cols={1} spacing={10}>
      {CARD_STYLES.map((style) => (
        <AccountCard
          key={style}
          name={`${style} card`}
          meta="PrivatBank"
          balance={style === 'Solid' ? -4312 : 12784}
          currency="UAH"
          cardStyle={style}
          onClick={fn()}
          onAdd={fn()}
          addLabel={`Add a transaction from ${style} card`}
        />
      ))}
    </SimpleGrid>
  );
}

export const WithAddEdge: Story = {
  render: () => <WithEdges />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('button', { name: 'Add a transaction from Solid card' }),
    ).toBeInTheDocument();
  },
};

export const WithAddEdgeDark: Story = {
  render: () => <WithEdges />,
  globals: { colorScheme: 'dark' },
};

/** Kept from the family (F-030): an eye-off before a hidden account's name, coins before a balance-only one's. */
function KeptCards() {
  return (
    <SimpleGrid cols={2} spacing={14}>
      {CARD_STYLES.flatMap((style) => [
        <AccountCard
          key={`${style}-hidden`}
          name="Dollars at home"
          meta="Cash"
          balance={500}
          currency="USD"
          cardStyle={style}
          mark={{ share: 'Hidden', label: 'Hidden from the family' }}
        />,
        <AccountCard
          key={`${style}-balance`}
          name="Privat card"
          meta="PrivatBank"
          balance={12784}
          currency="UAH"
          cardStyle={style}
          mark={{ share: 'BalanceOnly', label: 'The family sees the balance only' }}
        />,
      ])}
    </SimpleGrid>
  );
}

export const KeptFromTheFamily: Story = {
  render: () => <KeptCards />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText('Hidden from the family:')).toHaveLength(4);
  },
};

export const KeptFromTheFamilyDark: Story = {
  render: () => <KeptCards />,
  globals: { colorScheme: 'dark' },
};
