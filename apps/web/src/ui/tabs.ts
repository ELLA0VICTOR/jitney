/** The ways to look through the list. The footer links to them as well. */
export const TABS = ["New", "Most backed", "Ending soon", "Places", "Business", "People", "Grants", "Finished"] as const;
export const tabLink = (tab: string) => (tab === "New" ? "/markets" : `/markets?show=${encodeURIComponent(tab)}`);
