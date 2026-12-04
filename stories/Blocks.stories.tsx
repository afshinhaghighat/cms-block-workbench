import type { Meta, StoryObj } from '@storybook/react-vite';
import { calloutBlock, cardsBlock, heroBlock, textBlock } from '../src/index';
import { Page, doc } from './helpers';

type Args = Record<string, unknown> & { __type: string };

const meta: Meta<Args> = {
  title: 'Blocks',
  render: ({ __type, ...fields }) => <Page document={doc([{ type: __type, id: __type, ...fields }])} />,
};
export default meta;

type Story = StoryObj<Args>;

export const Hero: Story = {
  args: { __type: 'hero', ...heroBlock.example, align: 'start', theme: 'paper' },
  argTypes: {
    align: { control: 'inline-radio', options: ['start', 'center'] },
    theme: { control: 'inline-radio', options: ['paper', 'ink', 'accent'] },
    __type: { table: { disable: true } },
  },
};

export const HeroInk: Story = {
  name: 'Hero · ink, centred',
  args: { ...Hero.args, theme: 'ink', align: 'center', image: undefined },
  argTypes: Hero.argTypes,
};

export const HeroAccent: Story = {
  name: 'Hero · accent',
  args: { ...Hero.args, theme: 'accent', eyebrow: 'Release notes', title: 'Version 4.2 is out' },
  argTypes: Hero.argTypes,
};

export const Text: Story = {
  args: { __type: 'text', ...textBlock.example, width: 'narrow', dropCap: true },
  argTypes: { width: { control: 'inline-radio', options: ['narrow', 'wide'] }, __type: { table: { disable: true } } },
};

export const Cards: Story = {
  args: { __type: 'cards', ...cardsBlock.example, columns: 3, withImages: true },
  argTypes: { columns: { control: 'inline-radio', options: [2, 3, 4] }, __type: { table: { disable: true } } },
};

export const Callout: Story = {
  args: { __type: 'callout', ...calloutBlock.example, action: { label: 'Learn more', href: '#more' } },
  argTypes: { tone: { control: 'inline-radio', options: ['info', 'success', 'warning', 'danger'] }, __type: { table: { disable: true } } },
};

export const CalloutTones: Story = {
  name: 'Callout · all tones',
  render: () => (
    <Page
      document={doc(
        (['info', 'success', 'warning', 'danger'] as const).map((tone) => ({
          type: 'callout',
          id: tone,
          tone,
          title: `${tone[0]!.toUpperCase()}${tone.slice(1)} callout`,
          body: 'Callouts carry **one** message the reader should not miss.',
        })),
      )}
    />
  ),
};
