import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'CMS Block Workbench',
    brandUrl: 'https://afshinhaghighat.github.io/cms-block-workbench/',
    brandTarget: '_self',
    fontBase: '"DM Sans", "Inter", system-ui, sans-serif',
    fontCode: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    colorPrimary: '#c2410c',
    colorSecondary: '#c2410c',
    appBg: '#f3ecdf',
    appContentBg: '#fbf7ef',
    appBorderColor: '#e4dccd',
    appBorderRadius: 10,
    textColor: '#1d1a16',
    barBg: '#fbf7ef',
    barSelectedColor: '#c2410c',
  }),
});
