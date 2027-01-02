import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, userEvent, within } from 'storybook/test';
import { MockFetch, type MockRoutes } from '../../test/mockFetch';
import { shiftMonth, thisMonth } from './budget';
import { BudgetPage } from './BudgetPage';
import {
  monthInDollars,
  monthWithRentInDollars,
  monthWithLongLists,
  monthWithNothingInGroups,
  monthWithSpendingOutsideThePlan,
  notPlannedMonth,
  plannedMonth,
} from './budgetTestData';
import { PushPreview, ReminderBanner } from './Reminder';
import { JARS, JARS_IN_FAMILY, OVERVIEW_WITH_JARS } from '../jars/jarsTestData';
import { monthWithTaxes } from '../taxes/taxesTestData';
import { familyOf } from '../family/familyViewsFakeApi';
import { OLENA_ID } from '../family/familyTestData';
import { FAMILY, NOBODY_ELSE, whoseOf, WhoseMoneyContext } from '../family/whose';
import {
  familyMonth,
  familyMonthWithSpendingOutsideThePlan,
  familyNotPlanned,
} from './familyBudgetTestData';

/**
 * The month with 85 000 in total and four jars planned (the final prototype's three, 32 000, and I-039's dollar cushion,
 * $100 ≈ 4 135 ₴), within it beside the groups.
 */
function withJars(month: ReturnType<typeof plannedMonth>): ReturnType<typeof plannedMonth> {
  const jar = (id: string, planned: number, setAside: number) => {
    const item = JARS.find((j) => j.id === id);
    return {
      id,
      name: item?.name ?? id,
      icon: item?.icon ?? 'Car',
      color: item?.color ?? 'Blue',
      currency: item?.currency ?? 'UAH',
      planned,
      setAside,
      isClosed: false,
      planOrder: 0,
    };
  };
  return {
    ...month,
    total: 85_000,
    // I-043: what was set aside this month (12 000 ₴ and $40 ≈ 1 654 ₴) comes out of what's left of it
    saved: { ...month.saved, leftOfBudgets: 85_000 - Number(month.spent), intoJars: 13_654 },
    jars: [
      jar('car', 15_000, 0),
      jar('carpathians', 5_000, 0),
      jar('laptop', 12_000, 12_000),
      jar('cushion', 100, 40),
    ],
  };
}

interface BudgetProps {
  /** `planned`: the final prototype's month; `next`: next month, not planned; `new`: never planned anything. */
  data?: 'planned' | 'next' | 'new' | 'loading' | 'error';
  /** With saving jars (F-034): four planned in the month (one in dollars, I-039), within its total of 85 000. */
  jars?: boolean;
  /** I-037: Subscriptions (no budget of its own) spent 150 in a category without a budget. */
  outside?: boolean;
  /** I-046: the month's budget and nothing planned in any group. */
  nothingInGroups?: boolean;
  /** I-041: Rent planned in dollars, $500, counted in Home expenses at today's rate. */
  dollars?: boolean;
  /** I-042: the month's total ($1 300) and Daily living's own budget ($600) kept in dollars. */
  salaryInDollars?: boolean;
  /** I-050: the month's budget lowered to 46 000 under the 47 500 its groups take. */
  overPlanned?: boolean;
  /** Thirteen rows in how the month is planned and nine spent outside the plan. */
  longLists?: boolean;
  /** I-051: `longLists` in a 62 000 budget: 5 527 spent beyond the plan, 7 373 free. */
  beyondPlan?: boolean;
  /**
   * F-036: Olena in a family with Andriy, the lens on Family: the family's plan (`planned`), or not planned yet
   * (`notPlanned`); `outside`: Daily living spent without a budget (I-046).
   */
  family?: 'planned' | 'notPlanned' | 'outside';
  /** I-049: 50 000 ₴ planned, mum's 2 000 ₴ and a 1 500 ₴ bonus added: the month's budget is 53 500 ₴. */
  incomeAdded?: boolean;
  /**
   * I-053: 12 000 ₴ taken out of Summer in the Carpathians to spend, added to the budget (62 000 ₴), and a 34 000 ₴
   * laptop and a 500 ₴ cable left out of it.
   */
  jarSpent?: boolean;
  /** B-054: with saving jars, and 5 022 ₴ of the month set aside for taxes. */
  taxes?: boolean;
}

/** The Budget page (F-033) with a fake API. */
function BudgetScreen({
  data = 'planned',
  jars = false,
  outside = false,
  nothingInGroups = false,
  dollars = false,
  salaryInDollars = false,
  overPlanned = false,
  longLists = false,
  beyondPlan = false,
  family,
  incomeAdded = false,
  jarSpent = false,
  taxes = false,
}: BudgetProps) {
  const month = thisMonth();
  const routes: MockRoutes = {
    '/api/budget/family':
      data === 'loading'
        ? 'pending'
        : data === 'error'
          ? { status: 500 }
          : (_, query) => {
              const asked = query.get('month') ?? month;
              return {
                json:
                  family === 'notPlanned'
                    ? familyNotPlanned(asked, shiftMonth(month, -1))
                    : family === 'outside'
                      ? familyMonthWithSpendingOutsideThePlan(asked)
                      : jars
                        ? withFamilyJar(familyMonth(asked))
                        : familyMonth(asked),
              };
            },
    'PUT /api/budget/family/{part}': { status: 204 },
    'PUT /api/budget/family/{part}/{id}': { status: 204 },
    'POST /api/budget/family/start': { status: 204 },
    '/api/budget':
      data === 'loading'
        ? 'pending'
        : data === 'error'
          ? { status: 500 }
          : (_, query) => {
              const asked = query.get('month') ?? month;
              return {
                json:
                  data === 'planned' && asked <= month
                    ? taxes
                      ? monthWithTaxes(asked)
                      : jars
                        ? withJars(plannedMonth(asked))
                        : nothingInGroups
                          ? monthWithNothingInGroups(asked)
                          : outside
                            ? monthWithSpendingOutsideThePlan(asked)
                            : dollars
                              ? monthWithRentInDollars(asked)
                              : salaryInDollars
                                ? monthInDollars(asked)
                                : overPlanned
                                  ? { ...plannedMonth(asked), total: 46_000 }
                                  : longLists
                                    ? monthWithLongLists(asked)
                                    : beyondPlan
                                      ? { ...monthWithLongLists(asked), total: 62_000 }
                                      : incomeAdded
                                        ? withIncomeAdded(plannedMonth(asked))
                                        : jarSpent
                                          ? withJarSpent(plannedMonth(asked))
                                          : plannedMonth(asked)
                    : notPlannedMonth(asked, data === 'new' ? null : month),
              };
            },
    'PUT /api/budget/{part}': { status: 204 },
    'PUT /api/budget/{part}/{id}': { status: 204 },
    'POST /api/budget/start': { status: 204 },
    'DELETE /api/budget': { status: 204 },
    '/api/jars': { json: jars || taxes ? (family ? JARS_IN_FAMILY : JARS) : [] },
    '/api/accounts': { json: OVERVIEW_WITH_JARS },
    // Today's rates, for a budget in another currency (I-041)
    '/api/rates': {
      json: { date: month, status: 'Current', rates: [{ currency: 'USD', rate: 41.35 }] },
    },
    'POST /api/jars/saved-money': { status: 204 },
    // Storybook has no service worker: the reminder's card stays away, as in a browser without push
    '/api/push/key': { json: { publicKey: null } },
  };
  const search = data === 'next' ? `?month=${shiftMonth(month, 1)}` : '';
  return (
    <MemoryRouter initialEntries={[`/budget${search}`]}>
      <MockFetch routes={routes}>
        <WhoseMoneyContext.Provider value={family ? FAMILY_LENS : NOBODY_ELSE}>
          {/* The page scrolls in its own area, as in the app's shell */}
          <main
            style={longLists ? { height: 'calc(100dvh - 2rem)', overflowY: 'auto' } : undefined}
          >
            <BudgetPage />
          </main>
        </WhoseMoneyContext.Provider>
      </MockFetch>
    </MemoryRouter>
  );
}

/** The family's month with Italy in September in its plan (F-037): 6 000 planned, 14 000 set aside by both. */
function withFamilyJar(data: ReturnType<typeof familyMonth>): ReturnType<typeof familyMonth> {
  return {
    ...data,
    month: {
      ...data.month,
      // I-043: the 14 000 set aside this month is the family's month's jar money
      saved: { ...data.month.saved, intoJars: 14_000 },
      jars: [
        {
          id: 'italy',
          name: 'Italy in September',
          icon: 'Plane',
          color: 'Orange',
          currency: 'UAH',
          planned: 6_000,
          setAside: 14_000,
          isClosed: false,
          planOrder: 0,
        },
      ],
    },
  };
}

/** Olena's lens on Family, in a family with Andriy (F-036). */
const FAMILY_LENS = whoseOf(FAMILY, familyOf('Couple')?.members ?? [], OLENA_ID, () => undefined);

const desktop = { viewport: { value: 'desktop', isRotated: false } };

/** I-049: mum's 2 000 ₴ and a 1 500 ₴ bonus added to the month's 50 000 ₴. */
function withIncomeAdded(month: ReturnType<typeof plannedMonth>): ReturnType<typeof plannedMonth> {
  return {
    ...month,
    total: 53_500,
    saved: { ...month.saved, leftOfBudgets: Number(month.saved.leftOfBudgets) + 3_500 },
    added: [
      {
        id: 'gift',
        personId: 'olena',
        date: `${month.month}-01`,
        category: 'Gifts',
        note: 'From mom',
        amount: 2_000,
        fromJar: false,
      },
      {
        id: 'bonus',
        personId: 'olena',
        date: `${month.month}-01`,
        category: 'Salary',
        note: 'Bonus',
        amount: 1_500,
        fromJar: false,
      },
    ],
  };
}

const meta = {
  title: 'Budget/Budget page',
  component: BudgetScreen,
  args: {},
} satisfies Meta<typeof BudgetScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The phone: what's left of the month big with its bar, then the groups one under the other. */
export const Phone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('month-left')).toHaveTextContent('18 518 ₴');
    await expect(canvas.getByRole('region', { name: 'Daily living' })).toHaveTextContent(
      '607 ₴ over',
    );
  },
};

/** The saved money is less the month's taxes, both ways, and says so (B-054). */
export const SavedMoneyAfterTaxes: Story = {
  args: { taxes: true },
  play: async ({ canvasElement }) => {
    const saved = await within(canvasElement).findByRole('region', { name: 'Saved money' });
    await expect(saved).toHaveTextContent('13 496 ₴left of the budgets');
    await expect(saved).toHaveTextContent('15 496 ₴income minus expenses and taxes');
  },
};

/** The desktop: the month in a column on the left, the groups on the right. */
export const Desktop: Story = { globals: desktop };

/**
 * The month's budget with nothing planned in any group (I-046, owner's review of PR #139): the plan's block says so in
 * a line, no empty bar; the spending is under it in *Spent outside the plan*.
 */
export const NothingInGroups: Story = {
  args: { nothingInGroups: true },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const plan = await within(canvasElement).findByRole('region', { name: /is planned$/ });
    await expect(plan).toHaveTextContent('No group has a budget yet.');
  },
};

/**
 * A plan bigger than the month's budget (I-050): the slip's key ends with "Over the budget by 1 500 ₴" in red (I-051),
 * its bar running past a mark where the budget ends, and the plan's bar is filled by the groups. A budget dialog opened
 * from here warns in orange as an amount is typed, and still saves.
 */
export const OverPlanned: Story = {
  args: { overPlanned: true },
  globals: desktop,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('month-free')).toHaveTextContent(
      'Over the budget by 1 500 ₴',
    );
  },
};

/**
 * The month's free money (I-051): the slip's bar split into what was spent in the plan, beyond it (striped: 4 720 in
 * categories no budget covers, 807 over three categories' budgets), still to spend, and free; the key under it with a
 * hint on each item (hover, focus or tap). The slim bar at the top says "7 373 ₴ free" next to what's left.
 */
export const SpentBeyondThePlan: Story = {
  args: { beyondPlan: true },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('month-free')).toHaveTextContent(
      'Free 7 373 ₴',
    );
  },
};

/** The free money on the desktop, the hint of *Spent beyond the plan* open. */
export const SpentBeyondThePlanDesktop: Story = {
  args: { beyondPlan: true },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByTestId('month-free');
    canvas.getByText('Spent beyond the plan').closest('li')?.focus();
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('tooltip'),
    ).toHaveTextContent('It all comes out of the free money.');
  },
};

/**
 * Incomes added to the month's budget (I-049): the slip's "Left of 53 500 ₴" has its figure underlined with dots; its
 * hint (hover, focus or a tap) says how the budget is made: *Planned* 50 000 ₴, each income added in green, *Budget*.
 */
export const IncomeAdded: Story = {
  args: { incomeAdded: true },
  play: async ({ canvasElement }) => {
    const figure = await within(canvasElement).findByTestId('budget-made');
    figure.focus();
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('tooltip'),
    ).toHaveTextContent('Planned50 000 ₴');
  },
};

/** The same on the desktop. */
export const IncomeAddedDesktop: Story = { ...IncomeAdded, globals: desktop };

/** I-053: 12 000 ₴ taken out of a jar to spend, added to the budget; a laptop and its cable left out of it. */
function withJarSpent(month: ReturnType<typeof plannedMonth>): ReturnType<typeof plannedMonth> {
  return {
    ...month,
    total: 62_000,
    saved: {
      ...month.saved,
      leftOfBudgets: Number(month.saved.leftOfBudgets) + 12_000,
      net: Number(month.saved.net) - 34_500,
    },
    added: [
      {
        id: 'carpathians',
        personId: 'olena',
        date: `${month.month}-01`,
        category: null,
        note: null,
        amount: 12_000,
        jar: 'Summer in the Carpathians',
        fromJar: true,
      },
    ],
    notCounted: [
      {
        id: 'laptop',
        personId: 'olena',
        date: `${month.month}-01`,
        category: 'Electronics',
        note: 'MacBook Air',
        amount: 34_000,
      },
      {
        id: 'cable',
        personId: 'olena',
        date: `${month.month}-01`,
        category: 'Electronics',
        note: null,
        amount: 500,
      },
    ],
  };
}

/**
 * Jar money spent (I-053): the money taken out is in the budget's hint, *Taken out of Summer in the Carpathians*; beside
 * *Spent* "34 500 ₴ not counted", its hint listing the expenses left out of the budget, *Still in reports*.
 */
export const JarMoneySpent: Story = {
  args: { jarSpent: true },
  play: async ({ canvasElement }) => {
    const aside = await within(canvasElement).findByTestId('month-not-counted');
    await expect(aside).toHaveTextContent('34 500 ₴ not counted');
    aside.focus();
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('tooltip'),
    ).toHaveTextContent('Still in reports');
  },
};

/** The same on the desktop. */
export const JarMoneySpentDesktop: Story = { ...JarMoneySpent, globals: desktop };

/**
 * A group without its own budget that spent outside its planned categories (I-037): it reads 500 of 500, not over,
 * and the 150 shows apart in a quiet line.
 */
export const SpentOutsideThePlan: Story = {
  args: { outside: true },
  play: async ({ canvasElement }) => {
    const subscriptions = within(
      await within(canvasElement).findByRole('region', { name: 'Subscriptions' }),
    );
    await expect(subscriptions.getByRole('button', { name: /^Subscriptions/ })).toHaveTextContent(
      '500 ₴ of 500 ₴',
    );
    await expect(
      subscriptions.getByText('+ 150 ₴ in categories without a budget'),
    ).toBeInTheDocument();
  },
};

/** The same two lists long on the phone: every row in the page, so a swipe on them moves the page (B-034). */
export const LongLists: Story = {
  args: { longLists: true },
  play: async ({ canvasElement }) => {
    const outside = await within(canvasElement).findByRole('region', {
      name: 'Spent outside the plan',
    });
    await expect(outside).toHaveTextContent('Software');
  },
};

/**
 * A long month on the desktop (I-057): *How the 50 000 ₴ is planned* shows 10 of its 13 rows, with *Show all 13* under
 * them; the nine rows of *Spent outside the plan* show whole. The column scrolls with the page.
 */
export const LongListsDesktop: Story = {
  args: { longLists: true },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await expect(
      await page.findByRole('region', { name: 'Spent outside the plan' }),
    ).toHaveTextContent('Software');
    const plan = page.getByRole('region', { name: /is planned$/ });
    await expect(plan).toHaveTextContent('Parking');
    await expect(within(plan).getByRole('button', { name: 'Show all 13' })).toBeVisible();
  },
};

/**
 * A category's dialog with an amount that doesn't fit its group (I-050): an orange warning says what goes over, and Save
 * still saves.
 */
export const DialogWarns: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: /^Eating out/ }));
    const dialog = within(canvasElement.ownerDocument.body).getByRole('dialog', {
      name: 'Eating out',
    });
    const field = within(dialog).getByRole('textbox');
    await userEvent.clear(field);
    await userEvent.type(field, '9000');
    await expect(within(dialog).getByRole('status')).toHaveTextContent(
      'This makes Daily living 1 500 ₴ over budget.',
    );
  },
};

/** Delete the month's plan (owner's review of PR #115): it asks first. */
export const DeletePlan: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByTestId('month-left');
    const [button] = canvas.getAllByRole('button', { name: /^Delete .*’s plan$/ });
    if (button) await userEvent.click(button);
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', {
        name: /^Delete .*’s plan\?$/,
      }),
    ).toBeInTheDocument();
  },
};

/** Next month, not planned yet: start it from this month's plan, or empty. */
export const NotPlanned: Story = { args: { data: 'next' } };

/**
 * Rent planned in dollars (I-041): its row in dollars with the hryvnias at today's rate; its dialog (or + in a group)
 * has the currency beside the amount.
 */
export const RentInDollars: Story = { args: { dollars: true } };

export const RentInDollarsDesktop: Story = { args: { dollars: true }, globals: desktop };

/**
 * The month's total and Daily living's own budget kept in dollars (I-042: a salary in dollars): the slip says what's
 * left in dollars with the hryvnias at today's rate, the group's row in dollars; Change budget (or a group's dialog) has
 * the currency beside the amount.
 */
export const SalaryInDollars: Story = { args: { salaryInDollars: true } };

export const SalaryInDollarsDesktop: Story = {
  args: { salaryInDollars: true },
  globals: desktop,
};

/**
 * With saving jars (F-034): the month's jars after the groups with a plan, the saved money at the end of their card,
 * and *Jars* as a part of *How the 85 000 ₴ is planned*.
 */
export const WithJars: Story = { args: { jars: true } };

export const WithJarsDesktop: Story = { args: { jars: true }, globals: desktop };

/** The saved money split across jars: filled by the month's plan, each jar from an account. */
export const SavedMoneySplit: Story = {
  args: { jars: true },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Put into jars' }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: /saved money into jars$/,
    });
    await userEvent.click(within(dialog).getByRole('button', { name: /^Fill by/ }));
  },
};

/** I-065: the form as it opens: *All* in each empty amount puts all the saved money into that jar. */
export const SavedMoneyAllIntoOneJar: Story = {
  args: { jars: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Put into jars' }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: /saved money into jars$/,
    });
    await expect(within(dialog).getByRole('button', { name: 'All into Car' })).toBeVisible();
  },
};

/** I-065: 5 000 ₴ typed for the car, then *Rest* puts what it leaves into the Carpathians with one tap. */
export const SavedMoneyRestIntoOneJar: Story = {
  args: { jars: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Put into jars' }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: /saved money into jars$/,
    });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Into Car' }), '5000');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Rest into Summer in the Carpathians' }),
    );
    await expect(dialog).toHaveTextContent('Stays free 0 ₴');
  },
};

/** Someone who has never planned a month: only Start empty. */
export const NeverPlanned: Story = { args: { data: 'new' } };

/**
 * Starting a month empty (I-044): *Plan …* asks first for the month's budget, what you expect to earn, empty, with its
 * currency beside it; Start without it says so in red.
 */
export const PlanMonth: Story = {
  args: { data: 'new' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Start empty' }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: /^Plan /,
    });
    await userEvent.click(within(dialog).getByRole('button', { name: /^Start / }));
    await expect(
      await within(dialog).findByText('Enter what you expect to earn this month.'),
    ).toBeVisible();
  },
};

/** The month's budget changed (I-044): *Change budget* has the amount and its currency, and no *Remove budget*. */
export const ChangeBudget: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Change budget' }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: /’s budget$/,
    });
    await expect(within(dialog).getByRole('button', { name: 'Save' })).toBeVisible();
  },
};

export const Loading: Story = { args: { data: 'loading' } };

export const CouldNotLoad: Story = { args: { data: 'error' } };

/**
 * The family's plan (F-036) on the phone, the lens on Family: every bar is split by who spent it, with whose
 * amounts under "… of …", and *Who spent it* after the groups.
 */
export const Family: Story = {
  args: { family: 'planned' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('heading', { name: 'Who spent it' })).toBeInTheDocument();
  },
};

/**
 * The family's jars in the family's plan (F-037): its own Jars card plans the family's jars, and the family's saved
 * money, what's left of its budget or its income minus expenses (B-033), goes into them (I-043). The 14 000 put in comes out of the month's left.
 */
export const FamilyJars: Story = {
  args: { family: 'planned', jars: true },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const jars = await within(canvasElement).findByRole('region', { name: 'Jars' });
    await expect(within(jars).getByText('Italy in September')).toBeInTheDocument();
    await expect(within(jars).getByRole('region', { name: 'Saved money' })).toHaveTextContent(
      'income minus expenses',
    );
  },
};

/** The family's jars on the phone (I-043): its saved money card. */
export const FamilyJarsPhone: Story = { args: { family: 'planned', jars: true } };

/** The family's plan on the desktop: *Who spent it* first in the month's column. */
export const FamilyDesktop: Story = { args: { family: 'planned' }, globals: desktop };

/**
 * The family's month with Daily living spent without a budget (I-046): *Spent outside the plan* under how its total is
 * planned, as a person's month has it.
 */
export const FamilySpentOutsideThePlan: Story = {
  args: { family: 'outside' },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const outside = await within(canvasElement).findByRole('region', {
      name: 'Spent outside the plan',
    });
    await expect(outside).toHaveTextContent('11 460 ₴ in categories without a budget');
  },
};

/** The family's month not planned yet: start it from the family's last plan, for everyone. */
export const FamilyNotPlanned: Story = { args: { family: 'notPlanned' } };

export const FamilyLoading: Story = { args: { family: 'planned', data: 'loading' } };

/** The banner over the other pages while this month isn't planned (here over an empty page). */
export const Banner: StoryObj = {
  render: () => (
    <MemoryRouter initialEntries={['/transactions']}>
      <MockFetch
        routes={{
          '/api/budget': { json: notPlannedMonth(thisMonth(), shiftMonth(thisMonth(), -1)) },
        }}
      >
        <Routes>
          <Route path="*" element={<ReminderBanner />} />
        </Routes>
      </MockFetch>
    </MemoryRouter>
  ),
};

/** The reminder on the 1st as a phone shows it: the picture on the Budget page's card. */
export const Notification: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 320 }}>
      <PushPreview />
    </div>
  ),
};
