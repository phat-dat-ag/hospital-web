export const siteWidth = 'mx-auto w-[min(100%_-_2rem,72rem)]';
export const brand = 'font-[750] text-ink no-underline';
export const lead = 'mb-6 max-w-[55ch] text-muted';
export const supportingText = 'mt-1 block font-normal wrap-anywhere text-muted';

const panelFrame =
  'rounded-panel border border-solid p-[clamp(1rem,3vw,1.6rem)]';
export const panel = `${panelFrame} border-line bg-surface`;
export const notice = `${panelFrame} mt-4 border-line bg-accent-soft`;
export const errorNotice = `${panelFrame} m-0 border-error bg-surface text-error`;

const buttonBase =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg ' +
  'border border-solid border-accent px-4 py-[0.45rem] font-[650] no-underline ' +
  '[font-family:inherit] [font-size:inherit] [line-height:inherit] ' +
  'hover:underline disabled:cursor-wait disabled:opacity-75';

export const buttonStyles = {
  primary: `${buttonBase} bg-accent text-surface`,
  secondary: `${buttonBase} bg-surface text-accent`,
};
