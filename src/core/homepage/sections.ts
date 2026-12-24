export const SEL = {
  container: '[data-testid="HomePageContainerTestId"]',
  friends: '.friend-carousel-container',
  sections: '.game-sort-carousel-wrapper, [data-testid="home-page-game-grid"]',
  headerLink: 'a[data-testid="section-header-title-subtitle-container"]',
};

const SORT_IDS = { favorites: '100000001', continue: '100000003' };

export type Role =
  | 'leading' | 'friends' | 'continue' | 'bookmarks' | 'favorites'
  | 'toggle' | 'recommended' | 'trailing';

/** CSS `order` per role. Gaps leave room to insert things later. */
export const ORDER: Record<Role, number> = {
  leading: 0,
  friends: 0,
  continue: 10,
  bookmarks: 20,   // step 5 will inject the Bookmarks section here
  favorites: 30,
  toggle: 40,
  recommended: 50,
  trailing: 60,
};

export function findRoot(): HTMLElement | null {
  const container = document.querySelector<HTMLElement>(SEL.container);
  const inner = container?.querySelector<HTMLElement>(':scope > div');
  if (inner) return inner;
  // fallback: parent of the first known section
  return document.querySelector<HTMLElement>(SEL.sections)?.parentElement ?? null;
}

export function classify(section: Element): 'continue' | 'favorites' | 'recommended' {
  const href =
    section.querySelector(SEL.headerLink)?.getAttribute('href') ?? '';
  const sortId = /[?&]sortId=(\d+)/.exec(href)?.[1];
  if (sortId === SORT_IDS.continue) return 'continue';
  if (sortId === SORT_IDS.favorites) return 'favorites';

  // fallback: the URL path (not translated either)
  const path = /\/charts\/v2\/([^/?#]+)/i.exec(href)?.[1]?.toLowerCase();
  if (path === 'continue') return 'continue';
  if (path === 'favorites') return 'favorites';
  return 'recommended';
}

/** Tags every child of `root` with data-rht-role. Returns the recommended sections. */
export function tagSections(root: HTMLElement): HTMLElement[] {
  const recommended: HTMLElement[] = [];
  let seenFriends = false;

  for (const el of Array.from(root.children) as HTMLElement[]) {
    if (el.hasAttribute('data-rht-own')) continue; // our own injected elements

    let role: Role;
    if (el.matches(SEL.friends)) {
      role = 'friends';
      seenFriends = true;
    } else if (el.matches(SEL.sections)) {
      role = classify(el);
      if (role === 'recommended') recommended.push(el);
    } else {
      role = seenFriends ? 'trailing' : 'leading';
    }

    if (el.dataset.rhtRole !== role) el.dataset.rhtRole = role;
  }
  return recommended;
}