import 'react';

/**
 * Lets `style` pass data-driven CSS custom properties (`style={{ '--bar-height': '40%' }}`), the only
 * inline style the project allows (eslint rule `local/style-custom-props-only`).
 */
declare module 'react' {
  interface CSSProperties {
    [customProperty: `--${string}`]: string | number | undefined;
  }
}
