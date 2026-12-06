import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'CMS Block Workbench',
    brandUrl: 'https://afshinhaghighat.github.io/cms-block-workbench/',
    brandTarget: '_self',
    fontBase: '"Roboto", system-ui, -apple-system, "Segoe UI", sans-serif',
    fontCode: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    colorPrimary: '#0f172a',
    colorSecondary: '#047857',
    appBg: '#f1f5f9',
    appContentBg: '#f8fafc',
    appBorderColor: '#e2e8f0',
    appBorderRadius: 10,
    textColor: '#0f172a',
    barBg: '#ffffff',
    barSelectedColor: '#047857',
  }),
});
