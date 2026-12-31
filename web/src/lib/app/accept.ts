// Copyright: Ankitects Pty Ltd and contributors
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

/** File endings that iOS and iPadOS have no type for. */
const UNKNOWN_TO_IOS = /\.(apkg|colpkg|anki-json)\b/i;

/** iPadOS presents itself as a Mac, but no Mac has a touch screen. */
export function isTouchApple(nav: Pick<Navigator, "userAgent" | "platform" | "maxTouchPoints">): boolean {
    return /iPhone|iPad|iPod/.test(nav.userAgent) || (/Mac/.test(nav.platform) && nav.maxTouchPoints > 1);
}

/**
 * The accept attribute to use for a file input. WebKit on iOS drops the
 * endings it does not know and lets the user choose only files of the types
 * left (WKFileUploadPanel's UTIsForMIMETypes), so ".apkg,.zip" makes every
 * .apkg greyed out. There, any file can be chosen, and the caller checks its
 * name.
 */
export function acceptFor(accept: string, nav: Parameters<typeof isTouchApple>[0]): string {
    return UNKNOWN_TO_IOS.test(accept) && isTouchApple(nav) ? "" : accept;
}
