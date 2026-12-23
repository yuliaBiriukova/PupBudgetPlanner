import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextInput } from '@mantine/core';
import { FieldMistake } from './FieldMistake';

const meta = {
  title: 'Components/Field mistake',
  component: FieldMistake,
  args: { children: 'Type a name.' },
  render: (args) => (
    <TextInput label="Name" placeholder="Holiday in Lviv" error={<FieldMistake {...args} />} />
  ),
} satisfies Meta<typeof FieldMistake>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Empty: the placeholder keeps its grey. */
export const Default: Story = {};

export const Dark: Story = { globals: { colorScheme: 'dark' } };

/** What was typed and the sign at the edge keep their colours too. */
export const Typed: Story = {
  render: (args) => (
    <TextInput
      label="Goal"
      defaultValue="40 000 or so"
      rightSection="₴"
      error={<FieldMistake {...args} />}
    />
  ),
  args: { children: 'Enter a goal like 40000, or leave it empty.' },
};
