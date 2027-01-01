import type { Save } from '../core/save';
import type { CrewId, GameId } from '../core/types';
import { LINKS, LINK_IDS, linkFrom, linkInto, type Link, type LinkId } from './links';

/** The only way help moves between games. The shell grants; games read. */
export class Links {
  constructor(private readonly save: Save) {}
  has(id: LinkId): boolean { return this.save.data.favors.includes(id); }
  grant(id: LinkId): void { if (!this.has(id)) this.save.change((d) => d.favors.push(id)); }
  grantFrom(crew: CrewId): Link | null {
    const link = linkFrom(crew);
    if (this.has(link.id)) return null;
    this.grant(link.id);
    return link;
  }
  all(): Array<Link & { ready: boolean }> { return LINK_IDS.map((id) => ({ ...LINKS[id], ready: this.has(id) })); }
  viewFor(game: GameId | null): LinkView { return new LinkView(this, game); }
}

/** What one game sees: the single link that helps it. */
export class LinkView {
  readonly link: Link | null;
  constructor(private readonly links: Links, game: GameId | null) { this.link = game ? linkInto(game) : null; }
  /** True when help has been earned and should be visible in the scene. */
  get active(): boolean { return !!this.link && this.links.has(this.link.id); }
}
