/** The part of `navigator` that tells a phone or tablet from a computer. */
export type TNavigatorInfo = {
  userAgent: string;
  userAgentData?: { mobile: boolean };
};

/**
 * Tells whether the popup runs on a phone or tablet, such as Firefox or Edge
 * for Android, where it opens over the whole screen rather than as a small
 * frame under the toolbar button.
 *
 * @param info What the browser says about itself.
 * @returns Whether it does.
 */
export function isMobile(info: TNavigatorInfo): boolean {
  return info.userAgentData?.mobile === true || /\b(?:Android|Mobile)\b/u.test(info.userAgent);
}
