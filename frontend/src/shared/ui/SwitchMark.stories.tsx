import type { Meta, StoryObj } from '@storybook/react-vite';
import { SwitchMark } from './SwitchMark';

const meta = {
  title: 'Shared/SwitchMark',
  component: SwitchMark,
  tags: ['autodocs'],
  args: { on: false },
} satisfies Meta<typeof SwitchMark>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Off: Story = {};

export const On: Story = {
  args: { on: true },
};

export const OnDark: Story = {
  args: { on: true },
  globals: { colorScheme: 'dark' },
};
