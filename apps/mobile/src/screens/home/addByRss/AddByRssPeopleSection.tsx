import type { AboutPerson } from '../../../components/content';
import { PeoplePane } from '../../../components/content';
import type { AddByRssSectionPaneProps } from './addByRssSectionPane';

/**
 * Add by RSS People chip. Cast and Appearances come from the feed stored on this phone.
 */
export function AddByRssPeopleSection({ detail, listHeader }: AddByRssSectionPaneProps) {
  const appearancePeople: AboutPerson[] = detail.appearances.map((appearance, index) => ({
    appearanceCount: appearance.itemCount,
    href: null,
    id: index + 1,
    img: appearance.img,
    name: appearance.name,
    personIdText: null,
    role: null,
    titles: appearance.roles,
  }));

  return (
    <PeoplePane
      appearancePeople={appearancePeople}
      isLoading={false}
      listHeader={listHeader}
      people={detail.people}
      testIDPrefix="add-by-rss-home"
    />
  );
}
