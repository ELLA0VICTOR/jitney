import "react";

declare module "react" {
  /** Lets components pass CSS variables, such as the delay of a reveal. */
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
