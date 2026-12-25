import type { Collection } from '@context-use/context-use/client';

type Member = {
  resourceType: string;
  readableId: string;
  title: string;
  properties: Record<string, string>;
};

export function CollectionTable({
  collection,
  members,
}: {
  collection: Collection;
  members: Member[];
}) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need to scroll to offscreen columns.
    <section className="collection-scroll" aria-label={`${collection.title} columns`} tabIndex={0}>
      <table aria-label={collection.title}>
        <thead>
          <tr>
            <th scope="col">Title or name</th>
            {collection.properties.map((property) => (
              <th key={property.key} scope="col">
                {property.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={`${member.resourceType}:${member.readableId}`}>
              <th scope="row">
                {member.title}
                <small>{member.resourceType}</small>
              </th>
              {collection.properties.map(({ key }) => {
                const value = Object.hasOwn(member.properties, key) && member.properties[key];
                return <td key={key}>{value || '—'}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
