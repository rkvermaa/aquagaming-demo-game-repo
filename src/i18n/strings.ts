/**
 * i18n / content strings for the lobby.
 *
 * In a production project these would be loaded from a translation service
 * (e.g. i18next, FormatJS). For this story the strings are centralised here
 * so the component never hard-codes copy — the keys match the architecture
 * plan §4.4 naming convention.
 *
 * Keys:
 *   lobby.recentlyPlayed.emptyState.description
 *   lobby.recentlyPlayed.emptyState.browseButton
 */
export const strings: Record<string, string> = {
  'lobby.recentlyPlayed.emptyState.description':
    "Games you've played recently will appear here.",
  'lobby.recentlyPlayed.emptyState.browseButton': 'Browse all games',
};

/**
 * Minimal t() helper — replace with the project's real i18n function when
 * the translation layer is wired up.
 */
export function t(key: string): string {
  return strings[key] ?? key;
}
