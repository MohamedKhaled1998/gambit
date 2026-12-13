/** A card's value or a goblet's total as read: a true minus sign (U+2212, never a hyphen) for a −1, Western digits in every language. */
export const signed = (n: number): string => (n < 0 ? `−${-n}` : String(n));

/** `signed`, with a −1 isolated left to right so the minus sign stays beside its digit in Arabic text. */
export const signedIsolated = (n: number): string => (n < 0 ? `⁦${signed(n)}⁩` : signed(n));
