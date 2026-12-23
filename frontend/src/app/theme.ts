import {
  ActionIcon,
  Button,
  Checkbox,
  createTheme,
  defaultVariantColorsResolver,
  Input,
  Menu,
  ScrollArea,
  SegmentedControl,
  type CSSVariablesResolver,
  type MantineColorsTuple,
  type VariantColorsResolver,
} from '@mantine/core';
import { SCROLL_BAR_HIDE_DELAY } from '../shared/ui/FadingScrollArea';
import { cx } from '../shared/ui/cx';
import mistake from '../shared/ui/Mistake.module.css';
import themeClasses from './theme.module.css';

// The single place for theme settings (docs/DESIGN_RULES.md). Colors: "charcoal and sky", chosen in F-010 from the
// prototypes in docs/changes/features/F-010-app-shell/prototypes/blocks.html.

/** Buttons: charcoal in light mode (shade 8), light grey in dark mode (shade 1). */
const charcoal: MantineColorsTuple = [
  '#f2f3f4',
  '#e9eaec',
  '#d3d6da',
  '#b4b9bf',
  '#8b9199',
  '#626872',
  '#474c54',
  '#363a40',
  '#26292e',
  '#1c1e21',
];

/** The logo (shade 4) and the accent that marks the open section (shade 7 light, shade 4 dark). */
const sky: MantineColorsTuple = [
  '#eef6fd',
  '#dcecfa',
  '#bfdcf5',
  '#a5cff1',
  '#8ec1ec',
  '#6aa6dc',
  '#4a89c6',
  '#2a62a3',
  '#1f4c82',
  '#163861',
];

/** Neutral greys for light mode: borders, hovers, inputs. */
const gray: MantineColorsTuple = [
  '#f5f6f7',
  '#ebedf0',
  '#e4e5e6',
  '#d7d8d9',
  '#b4b9bf',
  '#8b9199',
  '#626872',
  '#4a4f56',
  '#363a40',
  '#1c1e21',
];

/** Dark mode surfaces; Mantine uses dark[7] for the page, dark[6] for inputs, dark[4] for borders, dark[0] for text. */
const dark: MantineColorsTuple = [
  '#e9eaec',
  '#c4c6ca',
  '#a4a5a7',
  '#71747b',
  '#37383a',
  '#2e3035',
  '#1b1c1e',
  '#121315',
  '#0d0e0f',
  '#08090a',
];

/**
 * The app's button kinds besides the charcoal `filled` one (I-019): `quiet` the grey word (Cancel, Keep, actions in
 * rows), `danger` the red pill that confirms a delete, `danger-quiet` the red word (Delete in rows and forms).
 */
const variantColorResolver: VariantColorsResolver = (input) => {
  switch (input.variant) {
    case 'quiet':
      return {
        background: 'transparent',
        hover: 'var(--pup-color-hover)',
        color: 'var(--mantine-color-text)',
        border: 'none',
      };
    case 'danger':
      return {
        background: 'var(--pup-color-danger)',
        hover: 'var(--pup-color-danger-hover)',
        color: 'var(--pup-color-on-danger)',
        border: 'none',
      };
    case 'danger-quiet':
      return {
        background: 'transparent',
        hover: 'var(--pup-color-error-bg)',
        color: 'var(--pup-color-danger)',
        border: 'none',
      };
    default:
      return defaultVariantColorsResolver(input);
  }
};

export const theme = createTheme({
  colors: { charcoal, sky, gray, dark },
  variantColorResolver,
  primaryColor: 'charcoal',
  primaryShade: { light: 8, dark: 1 },
  autoContrast: true,
  fontFamily: 'Manrope, system-ui, sans-serif',
  headings: {
    fontFamily: 'Unbounded, system-ui, sans-serif',
    fontWeight: '300',
    sizes: {
      h1: { fontSize: '1.75rem', lineHeight: '1.2' },
    },
  },
  // Restrained weights (DESIGN_RULES custom rules): only 400 and 500 are loaded.
  fontWeights: { regular: '400', medium: '500', bold: '500' },
  // "Round" corners: 12 px for controls, 24 px for sheets and cards.
  radius: { xs: '6px', sm: '8px', md: '12px', lg: '16px', xl: '24px' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  respectReducedMotion: true,
  components: {
    // autoContrast picks the text color once, from the light-mode shade, so dark mode got white text on the
    // light button. Filled buttons in the primary color take the text color of the current scheme instead.
    // Every button is a 44 px pill (I-019); the sign-in screens make theirs 52 px.
    Button: Button.extend({
      defaultProps: { radius: 'xl' },
      classNames: { root: themeClasses.button },
      vars: (_theme, props) => ({
        root: {
          '--button-height': '44px',
          ...((props.variant ?? 'filled') === 'filled' && props.color === undefined
            ? { '--button-color': 'var(--pup-color-on-primary)' }
            : {}),
        },
      }),
    }),
    // Icon buttons: 44 px circles (I-019)
    ActionIcon: ActionIcon.extend({ defaultProps: { radius: 'xl', size: 44 } }),
    // One field for every form (I-019): 52 px, 16 px text and 16 px inside, the surface and the fields' border
    // (theme.module.css). In focus a 2 px accent border: Mantine only changes the border color
    Input: Input.extend({
      classNames: { wrapper: themeClasses.inputWrapper, input: themeClasses.input },
      vars: () => ({ wrapper: { '--input-height': '52px', '--input-fz': '16px' } }),
    }),
    // A mistake under a field, the same in every form (I-035); its icon comes with FieldMistake
    InputWrapper: Input.Wrapper.extend({
      classNames: { error: cx(mistake.mistake, mistake.underField) },
    }),
    // One pill switch (I-019): the picked option raised on the choice track, in the text colour
    SegmentedControl: SegmentedControl.extend({
      defaultProps: { radius: 'xl', withItemsBorders: false },
      classNames: {
        root: themeClasses.switch,
        indicator: themeClasses.switchIndicator,
        label: themeClasses.switchLabel,
      },
    }),
    Menu: Menu.extend({ classNames: { item: themeClasses.menuItem } }),
    // Pup's scroll bar for every scroll area, Mantine's own too (dropdowns): the look is in theme.module.css; it
    // shows while scrolling. Shared areas add the fades with FadingScrollArea (I-004). Autosize takes its own
    // defaults and passes them on, so it needs them too.
    ScrollArea: ScrollArea.extend({
      defaultProps: { type: 'scroll', scrollbarSize: 12, scrollHideDelay: SCROLL_BAR_HIDE_DELAY },
      classNames: { scrollbar: themeClasses.scrollbar, thumb: themeClasses.thumb },
    }),
    ScrollAreaAutosize: ScrollArea.Autosize.extend({
      defaultProps: { type: 'scroll', scrollbarSize: 12, scrollHideDelay: SCROLL_BAR_HIDE_DELAY },
    }),
    // A rounded square (the md default made the 20 px box a circle, like a radio) in the accent, the color of
    // picked rows and the active section
    Checkbox: Checkbox.extend({
      defaultProps: { radius: 'xs' },
      classNames: { input: themeClasses.checkboxInput },
      vars: () => ({
        root: {
          '--checkbox-color': 'var(--pup-color-accent)',
          '--checkbox-icon-color': 'var(--pup-color-surface)',
        },
      }),
    }),
  },
});

/** Colors Mantine has no token for (sidebar, accent, logo), plus the page and text colors of both schemes. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    // Display face for headings, amounts and the app name
    '--pup-font-display': 'Unbounded, system-ui, sans-serif',
  },
  light: {
    '--mantine-color-body': '#f5f6f7',
    '--mantine-color-text': '#1c1e21',
    '--mantine-color-dimmed': '#57585b',
    '--pup-color-on-primary': '#f5f6f7',
    '--pup-color-sidebar': '#ebedf0',
    '--pup-color-surface': '#fcfcfd',
    '--pup-color-rule': '#d7d8d9',
    '--pup-color-hover': '#e8e9ea',
    '--pup-color-accent': 'var(--mantine-color-sky-7)',
    '--pup-color-active-bg': '#e7ecf1',
    '--pup-color-logo': 'var(--mantine-color-sky-4)',
    '--pup-color-logo-mark': '#1c1e21',
    '--pup-color-tooltip': '#1c1e21',
    '--pup-color-on-tooltip': '#f5f6f7',
    '--pup-shadow-float': '0 8px 24px rgba(15, 17, 20, 0.1)',
    // Sign-in screens (F-011): the charcoal brand half, the Sign in / Create account switch, field borders (3:1)
    '--pup-color-hero': '#26292e',
    '--pup-color-on-hero': '#f5f6f7',
    '--pup-color-hero-muted': '#b4b9bf',
    '--pup-color-hero-rule': '#474c54',
    '--pup-color-switch': '#ebedf0',
    '--pup-color-switch-active': '#fcfcfd',
    // The pill switch's track and the keypad's keys (I-019); the picked pill is --pup-color-switch-active
    '--pup-color-choice': '#ebedf0',
    '--pup-shadow-switch': '0 1px 3px rgba(15, 17, 20, 0.14)',
    '--pup-color-field-border': '#7c828a',
    // Errors: field messages and the banner
    '--mantine-color-error': '#b3261e',
    '--pup-color-error-bg': '#fbeceb',
    '--pup-color-error-text': '#8c1d18',
    // Warnings that don't stop a save, in orange (I-050: a plan bigger than its budget)
    '--pup-color-warning-text': '#8a4500',
    // Delete buttons (F-028)
    '--pup-color-danger': '#b3261e',
    '--pup-color-danger-hover': '#9c211a',
    '--pup-color-on-danger': '#fcfcfd',
    // Amounts below zero (a debt, an expense), and the tint of a picked or new thing
    '--pup-color-expense': '#b3261e',
    '--pup-color-tint': '#e7ecf1',
    // A row just saved, lit for a moment (F-018)
    '--pup-color-fresh': '#fdf3d6',
    // Income, and the tags of the Categories page (F-015): neutral, income ones green
    '--pup-color-income': '#1f7a4d',
    '--pup-color-income-bg': '#e4f1ea',
    // Transfers (F-019): neither in nor out, in the accent
    '--pup-color-transfer': 'var(--pup-color-accent)',
    '--pup-color-tag': '#ebedf0',
    // The Solid account card (F-014): charcoal here, light grey in dark mode
    '--pup-card-solid': '#26292e',
    '--pup-card-solid-hover': '#363a40',
    '--pup-card-on-solid': '#f5f6f7',
    '--pup-card-solid-muted': '#b4b9bf',
    '--pup-card-solid-debt': '#f2958c',
    // The Transactions page (F-020): the totals slip is the Solid card's charcoal (light grey in dark mode), the days
    // are till receipts on paper with dotted rules, and the calendar's days go four steps of red by what they cost
    '--pup-slip-received': '#7fd1a4',
    '--pup-slip-track': 'rgba(245, 246, 247, 0.16)',
    '--pup-slip-hover': 'rgba(245, 246, 247, 0.1)',
    '--pup-color-paper': '#fffefb',
    '--pup-color-paper-dots': '#a9abae',
    '--pup-color-paper-shadow': 'rgba(28, 30, 33, 0.1)',
    '--pup-heat-1': 'color-mix(in srgb, var(--pup-color-expense) 12%, var(--pup-color-surface))',
    '--pup-heat-2': 'color-mix(in srgb, var(--pup-color-expense) 28%, var(--pup-color-surface))',
    '--pup-heat-3': 'color-mix(in srgb, var(--pup-color-expense) 50%, var(--pup-color-surface))',
    '--pup-heat-4': 'var(--pup-color-expense)',
    '--pup-color-on-heat': '#fcfcfd',
  },
  dark: {
    '--mantine-color-body': '#121315',
    '--mantine-color-text': '#e9eaec',
    '--mantine-color-dimmed': '#a4a5a7',
    '--pup-color-on-primary': '#121315',
    '--pup-color-sidebar': '#18191b',
    '--pup-color-surface': '#1b1c1e',
    '--pup-color-rule': '#37383a',
    '--pup-color-hover': '#212224',
    '--pup-color-accent': 'var(--mantine-color-sky-4)',
    '--pup-color-active-bg': '#262f37',
    '--pup-color-logo': 'var(--mantine-color-sky-4)',
    '--pup-color-logo-mark': '#121315',
    '--pup-color-tooltip': '#e9eaec',
    '--pup-color-on-tooltip': '#121315',
    '--pup-shadow-float': '0 10px 28px rgba(0, 0, 0, 0.45)',
    '--pup-color-hero': '#0b0c0d',
    '--pup-color-on-hero': '#e9eaec',
    '--pup-color-hero-muted': '#a4a5a7',
    '--pup-color-hero-rule': '#2e3035',
    '--pup-color-switch': '#121315',
    '--pup-color-switch-active': '#2e3035',
    // The pill switch's track: the tag's colour, so it shows on the page in dark mode
    '--pup-color-choice': '#26272a',
    '--pup-shadow-switch': 'none',
    '--pup-color-field-border': '#71747b',
    '--mantine-color-error': '#f2958c',
    '--pup-color-error-bg': '#3a1d1b',
    '--pup-color-error-text': '#f6b8b2',
    '--pup-color-warning-text': '#f3b26b',
    '--pup-color-danger': '#f2958c',
    '--pup-color-danger-hover': '#f6b8b2',
    '--pup-color-on-danger': '#121315',
    '--pup-color-expense': '#f2958c',
    '--pup-color-tint': '#262f37',
    '--pup-color-fresh': '#3a3420',
    '--pup-color-income': '#7fd1a4',
    '--pup-color-income-bg': '#1b2d23',
    '--pup-color-transfer': 'var(--pup-color-accent)',
    '--pup-color-tag': '#26272a',
    '--pup-card-solid': '#e9eaec',
    '--pup-card-solid-hover': '#d3d6da',
    '--pup-card-on-solid': '#1c1e21',
    '--pup-card-solid-muted': '#474c54',
    '--pup-card-solid-debt': '#a1221b',
    '--pup-slip-received': '#1a6b43',
    '--pup-slip-track': 'rgba(28, 30, 33, 0.14)',
    '--pup-slip-hover': 'rgba(28, 30, 33, 0.08)',
    '--pup-color-paper': '#1f2023',
    '--pup-color-paper-dots': '#5d5f63',
    '--pup-color-paper-shadow': 'rgba(0, 0, 0, 0.5)',
    // A brighter red under the steps, so the dark days aren't muddy
    '--pup-heat-1': 'color-mix(in srgb, #ee6a60 22%, var(--pup-color-surface))',
    '--pup-heat-2': 'color-mix(in srgb, #ee6a60 40%, var(--pup-color-surface))',
    '--pup-heat-3': 'color-mix(in srgb, #ee6a60 62%, var(--pup-color-surface))',
    '--pup-heat-4': 'var(--pup-color-expense)',
    '--pup-color-on-heat': '#121315',
  },
});
