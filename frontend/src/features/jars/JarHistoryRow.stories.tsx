import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { MockFetch } from '../../test/mockFetch';
import { Initials } from './FamilyJarParts';
import { JarHistoryRow } from './JarHistoryRow';
import classes from './Jars.module.css';
import { toJar } from './jarsApi';
import { JARS, JARS_IN_FAMILY } from './jarsTestData';

interface RowsProps {
  /** `family`: the Apartment, with Andriy's lines, which don't open. */
  whose?: 'mine' | 'family';
  /** The lines left out of their month's budget. */
  leftOut?: string[];
}

/** A jar's history lines (B-045) with a fake API. */
function HistoryRows({ whose = 'mine', leftOut = [] }: RowsProps) {
  const jar = (whose === 'family' ? JARS_IN_FAMILY : JARS).map(toJar)[0];
  if (!jar) return null;
  return (
    <MockFetch routes={{ 'PUT /api/jars/{id}/moves/{moveId}': { json: JARS[0] } }}>
      <ul className={classes.rows}>
        {jar.history.map((line) => {
          const person = jar.family?.people.find((item) => item.id === line.personId);
          const from = `from ${line.accountName ?? 'a hidden account'}`;
          return (
            <JarHistoryRow
              key={line.id}
              jar={jar}
              line={{ ...line, notCounted: leftOut.includes(line.id) }}
              text={
                person
                  ? `${person.isYou ? 'You' : person.name} put in ${from}`
                  : line.kind === 'PutIn'
                    ? `Put in ${from}`
                    : `Taken out to ${line.accountName ?? ''}`
              }
              who={person && <Initials names={[person.name]} />}
            />
          );
        })}
      </ul>
    </MockFetch>
  );
}

const meta = {
  title: 'Jars/Jar history line',
  component: HistoryRows,
  args: {},
} satisfies Meta<typeof HistoryRows>;

export default meta;

type Story = StoryObj<typeof meta>;

/** On the phone: money put in opens with a tap, money taken out doesn't. */
export const Closed: Story = {};

/** Opened: whether its month's budget counts the money. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Put in from Mono black.*12.000/ }));
    await expect(
      canvas.getByRole('checkbox', { name: 'Don’t count in October’s budget' }),
    ).not.toBeChecked();
  },
};

/** Left out of its month's budget: the line says so, opened or not. */
export const LeftOut: Story = {
  args: { leftOut: ['m3', 'm5'] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /not counted in October’s budget/ }));
    await expect(
      canvas.getByRole('checkbox', { name: 'Don’t count in October’s budget' }),
    ).toBeChecked();
  },
};

/** A family jar: only your own lines open; the others' say they aren't counted. */
export const Family: Story = { args: { whose: 'family', leftOut: ['a5'] } };
