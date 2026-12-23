import type { Meta, StoryObj } from '@storybook/react-vite';
import { IssueText } from './IssueText';

const meta = {
  title: 'Components/Issue text',
  component: IssueText,
  args: { children: 'Couldn’t save the jar. Check the connection and try again.' },
} satisfies Meta<typeof IssueText>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Dark: Story = { globals: { colorScheme: 'dark' } };
