import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';
import { expect, userEvent, within } from 'storybook/test';
import { MockFetch, type MockRoutes } from '../../test/mockFetch';
import { thisMonth } from '../budget/budget';
import { plannedMonth } from '../budget/budgetTestData';
import { familyMonth } from '../budget/familyBudgetTestData';
import { JarsPage } from './JarsPage';
import { familyOf } from '../family/familyViewsFakeApi';
import { OLENA_ID } from '../family/familyTestData';
import { ME, NOBODY_ELSE, whoseOf, WhoseMoneyContext } from '../family/whose';
import {
  JARS,
  JARS_IN_FAMILY,
  OVERVIEW_IN_FAMILY,
  OVERVIEW_WITH_JARS,
  TOTAL_IN_FAMILY,
  TOTAL_WITH_JARS,
} from './jarsTestData';

interface JarsProps {
  /**
   * `jars`: the final prototype's five jars; `none`: someone without jars yet; `family`: F-037, Olena in a family with
   * Andriy, the family's two jars first; `familyFull`: the same, filled up to the icon and over it (B-055).
   */
  data?: 'jars' | 'none' | 'family' | 'familyFull' | 'loading' | 'error';
}

/** The Jars page (F-034) with a fake API: Olena's accounts and jars. */
function JarsScreen({ data: asked = 'jars' }: JarsProps) {
  const data = asked === 'familyFull' ? 'family' : asked;
  const familyJars =
    asked === 'familyFull'
      ? JARS_IN_FAMILY.map((jar) =>
          jar.family ? { ...jar, goal: Math.round(Number(jar.saved) * 1.1) } : jar,
        )
      : JARS_IN_FAMILY;
  const routes: MockRoutes = {
    '/api/jars':
      data === 'loading'
        ? 'pending'
        : data === 'error'
          ? { status: 500 }
          : { json: data === 'none' ? [] : data === 'family' ? familyJars : JARS },
    '/api/accounts': { json: data === 'family' ? OVERVIEW_IN_FAMILY : OVERVIEW_WITH_JARS },
    '/api/accounts/total': {
      json:
        data === 'none'
          ? { ...TOTAL_WITH_JARS, inJars: 0 }
          : data === 'family'
            ? TOTAL_IN_FAMILY
            : TOTAL_WITH_JARS,
    },
    '/api/rates': {
      json: { date: '2026-10-30', status: 'Current', rates: [{ currency: 'USD', rate: 41.35 }] },
    },
    // I-053: this month planned at 50 000 ₴, so money taken out can be added to its budget
    '/api/budget': (_, query) => ({ json: plannedMonth(query.get('month') ?? thisMonth()) }),
    // In the family, its month planned at 60 000 ₴ too: money taken out raises both (the owner's review, 2026-12-14)
    '/api/budget/family': (_, query) => ({ json: familyMonth(query.get('month') ?? thisMonth()) }),
    'PUT /api/jars/order': { status: 204 },
    'POST /api/jars': { json: JARS[0] },
    'PUT /api/jars/{id}': { json: JARS[0] },
    'POST /api/jars/{id}/moves': { json: JARS[0] },
    'PUT /api/jars/{id}/moves/{moveId}': { json: JARS[0] },
    'POST /api/jars/{id}/close': { status: 204 },
    'POST /api/jars/{id}/share': { json: JARS[0] },
    'POST /api/jars/{id}/make-mine': { json: JARS[0] },
  };
  return (
    <MemoryRouter initialEntries={['/jars']}>
      <MockFetch routes={routes}>
        <WhoseMoneyContext.Provider value={data === 'family' ? IN_FAMILY : NOBODY_ELSE}>
          <main>
            <JarsPage />
          </main>
        </WhoseMoneyContext.Provider>
      </MockFetch>
    </MemoryRouter>
  );
}

/** Olena in a family with Andriy, her own money in the lens (F-037). */
const IN_FAMILY = whoseOf(ME, familyOf('Couple')?.members ?? [], OLENA_ID, () => undefined);

const desktop = { viewport: { value: 'desktop', isRotated: false } };

const meta = {
  title: 'Jars/Jars page',
  component: JarsScreen,
  args: {},
} satisfies Meta<typeof JarsScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Family jars filled up to the icon and over it: it is light where your part covers it (B-055). */
export const FamilyFull: Story = { args: { data: 'familyFull' } };

/** The phone: what is set aside and free, the jars on a shelf, where the jar money lies. */
export const Phone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findAllByTestId('jar-tile')).toHaveLength(5);
  },
};

export const Desktop: Story = { globals: desktop };

/**
 * A jar held with the mouse (I-056): lifted over the others, which make its place. Hold it with a finger on the phone, or
 * move it with Shift and an arrow key.
 */
export const JarHeld: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const [car, , carpathians] = await within(canvasElement).findAllByTestId('jar-tile');
    if (!car || !carpathians) return;
    const from = car.getBoundingClientRect();
    const to = carpathians.getBoundingClientRect();
    const at = { clientX: from.left + 80, clientY: from.top + 80 };
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: car, coords: at },
      { target: car, coords: { clientX: at.clientX + 20, clientY: at.clientY } },
      {
        target: car,
        coords: { clientX: at.clientX + to.left - from.left - 24, clientY: at.clientY + 12 },
      },
    ]);
    await expect(car.closest('li')).toHaveAttribute('data-held', 'true');
  },
};

/** A jar opened: its goal, pace, this month's plan, where it lies and its history. */
export const JarWindow: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [car] = await canvas.findAllByTestId('jar-tile');
    if (car) await userEvent.click(car);
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Car' }),
    ).toBeInTheDocument();
  },
};

/** A line of the history opened (B-045): whether its month's budget counts the money put in. */
export const HistoryLineOpen: Story = {
  play: async ({ canvasElement }) => {
    const [car] = await within(canvasElement).findAllByTestId('jar-tile');
    if (car) await userEvent.click(car);
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Car',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: /^History/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: /^Put in from Mono black.*12.000/ }),
    );
    await expect(
      within(dialog).getByRole('checkbox', { name: 'Don’t count in October’s budget' }),
    ).toBeInTheDocument();
  },
};

/** Put in from an account: the quick-add form's amount display and account field. */
export const PutIn: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Put in Car' }));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Put into Car' }),
    ).toBeInTheDocument();
  },
};

/**
 * Take out to spend (I-053): under the amount *Add to December's budget*, off, with the budget now and with this money in
 * brackets, "(50 000 ₴ → 62 000 ₴)"; on, it says nothing more.
 */
export const TakeOutToBudget: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const car = (await within(canvasElement).findAllByTestId('jar-tile')).find((tile) =>
      tile.textContent.startsWith('Car'),
    );
    if (car) await userEvent.click(car);
    const jar = await body.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(jar).getByRole('button', { name: 'Take out' }));
    const dialog = await body.findByRole('dialog', { name: 'Take out of Car' });
    await userEvent.click(await within(dialog).findByLabelText('Amount'));
    const keys = within(dialog).queryByRole('group', { name: 'Amount keys' });
    if (keys)
      for (const key of ['1', '2', '0', '0', '0'])
        await userEvent.click(within(keys).getByRole('button', { name: key }));
    else await userEvent.keyboard('12000');
    await userEvent.click(await within(dialog).findByRole('checkbox', { name: /budget/ }));
    await expect(within(dialog).getByTestId('take-out-to-budget')).toHaveTextContent(
      '(50 000 ₴ → 62 000 ₴)',
    );
  },
};

/** The same on the desktop. */
export const TakeOutToBudgetDesktop: Story = { ...TakeOutToBudget, globals: desktop };

/**
 * In a family with both months planned (the owner's review, 2026-12-14): one box raises both, "Add to December's
 * budgets", *Yours (50 000 ₴ → 62 000 ₴)* and *The family's (60 000 ₴ → 72 000 ₴)* on lines of their own.
 */
export const TakeOutToBothBudgets: Story = {
  args: { data: 'family' },
  play: TakeOutToBudget.play,
};

/** The same on the desktop. */
export const TakeOutToBothBudgetsDesktop: Story = { ...TakeOutToBothBudgets, globals: desktop };

/** New jar: name, icon, colour, currency, goal, month and note. */
export const NewJar: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findAllByTestId('jar-tile');
    const [button] = canvas.getAllByRole('button', { name: 'New jar' });
    if (button) await userEvent.click(button);
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'New jar' }),
    ).toBeInTheDocument();
  },
};

/** Someone without jars: the dashed New jar and a line on what a jar is. */
export const Empty: Story = { args: { data: 'none' } };

export const Loading: Story = { args: { data: 'loading' } };

export const CouldNotLoad: Story = { args: { data: 'error' } };

/** F-037 on the phone: the family's jars first, each glass in layers (yours at the bottom) and "With Andriy". */
export const InFamily: Story = {
  args: { data: 'family' },
  play: async ({ canvasElement }) => {
    const [apartment] = await within(canvasElement).findAllByTestId('jar-tile');
    await expect(apartment).toHaveTextContent('With Andriy');
  },
};

export const InFamilyDesktop: Story = { args: { data: 'family' }, globals: desktop };

/** A family jar opened: saved together, who put in what, where it lies (a Hidden account unnamed), the history. */
export const FamilyJarWindow: Story = {
  args: { data: 'family' },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const [apartment] = await within(canvasElement).findAllByTestId('jar-tile');
    if (apartment) await userEvent.click(apartment);
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Apartment',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: /History/ }));
    await expect(within(dialog).getByText('Who put in what')).toBeInTheDocument();
  },
};

/** New jar in a family: Mine or the family's. */
export const NewFamilyJar: Story = {
  args: { data: 'family' },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findAllByTestId('jar-tile');
    const [button] = canvas.getAllByRole('button', { name: 'New jar' });
    if (button) await userEvent.click(button);
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'New jar',
    });
    await userEvent.click(within(dialog).getByText('The family’s'));
  },
};

/** A jar of yours edited in a family: Share with family, then Save and share. */
export const ShareWithFamily: Story = {
  args: { data: 'family' },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const tiles = await within(canvasElement).findAllByTestId('jar-tile');
    const car = tiles.find((tile) => tile.textContent.startsWith('Car'));
    if (car) await userEvent.click(car);
    const jar = await body.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(jar).getByRole('button', { name: 'Edit Car' }));
    const form = await body.findByRole('dialog', { name: 'Edit Car' });
    await userEvent.click(within(form).getByRole('button', { name: 'Share with family' }));
  },
};
