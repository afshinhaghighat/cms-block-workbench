import type { Meta, StoryObj } from '@storybook/react-vite';
import { z } from 'zod';
import { defaultRegistry, defineBlock } from '../src/index';
import { defaultComponents } from '../src/react/index';
import { Page, doc } from './helpers';

const meta: Meta = { title: 'Fallbacks' };
export default meta;
type Story = StoryObj;

export const UnknownType: Story = {
  render: () => <Page document={doc([{ type: 'testimonial', id: 'q', quote: 'Great!' }, { type: 'calout', id: 't', title: 'Typo' }])} />,
};

export const InvalidContent: Story = {
  render: () => <Page document={doc([{ type: 'cards', id: 'c', columns: 7, items: [] }, { type: 'hero', id: 'h', title: '', align: 'right' }])} />,
};

export const MissingAndBrokenMedia: Story = {
  render: () => (
    <Page
      document={doc([
        { type: 'hero', id: 'missing', title: 'No image chosen yet', image: null },
        { type: 'hero', id: 'broken', title: 'Image URL returns 404', image: { src: 'media/nope.jpg', alt: 'Nope' }, theme: 'ink' },
      ])}
    />
  ),
};

export const PublishedMode: Story = {
  name: 'Published mode skips broken blocks',
  render: () => (
    <Page
      mode="published"
      document={doc([
        { type: 'callout', id: 'a', tone: 'success', title: 'Rendered' },
        { type: 'testimonial', id: 'b' },
        { type: 'callout', id: 'c', tone: 'info', title: 'Also rendered' },
      ])}
    />
  ),
};

const crashy = defineBlock({ type: 'crashy', label: 'Crashy', schema: z.object({}), example: {} });
function Crashy(): never {
  throw new Error('This component threw during render.');
}

export const RenderCrash: Story = {
  render: () => (
    <Page
      registry={defaultRegistry.with(crashy)}
      components={{ ...defaultComponents, crashy: Crashy }}
      document={doc([{ type: 'crashy', id: 'x' }, { type: 'callout', id: 'ok', title: 'The block after a crash still renders' }])}
    />
  ),
};

export const UnreadableJson: Story = {
  render: () => <Page document={'{\n  "version": 2,\n  "blocks": [\n    { "type": "text", "body": "x" },\n  ]\n}'} />,
};
