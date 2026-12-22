import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextInput } from '@mantine/core';
import classes from './CategorySheets.module.css';
import { FieldMistake } from './FieldMistake';

const meta = {
  title: 'Categories/Field mistake',
  component: FieldMistake,
  args: { children: 'Type a name.' },
  render: (args) => (
    <TextInput
      label="Name"
      error={<FieldMistake {...args} />}
      classNames={{ input: classes.input, error: classes.error }}
    />
  ),
} satisfies Meta<typeof FieldMistake>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Dark: Story = { globals: { colorScheme: 'dark' } };
