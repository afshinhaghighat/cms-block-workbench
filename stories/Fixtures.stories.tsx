import type { Meta, StoryObj } from '@storybook/react-vite';
import { fixtures } from '../src/fixtures';
import { Page } from './helpers';

type Args = { slug: string; mode: 'editor' | 'published' };

const meta: Meta<Args> = {
  title: 'Fixtures',
  args: { mode: 'editor' },
  argTypes: { mode: { control: 'inline-radio', options: ['editor', 'published'] }, slug: { table: { disable: true } } },
  render: ({ slug, mode }) => <Page document={fixtures.find((f) => f.slug === slug)!.document} mode={mode} />,
};
export default meta;

type Story = StoryObj<Args>;

const story = (slug: string): Story => {
  const f = fixtures.find((x) => x.slug === slug)!;
  return { name: f.title, args: { slug }, parameters: { docs: { description: { story: f.notes } } } };
};

export const EditorialLanding = story('editorial-landing');
export const LongGermanTitle = story('long-german-title');
export const MissingMedia = story('missing-media');
export const RightToLeft = story('rtl-arabic');
export const Minimal = story('minimal');
export const UnknownBlock = story('unknown-block');
export const MalformedContent = story('malformed-content');
export const LegacyV1 = story('legacy-landing');
