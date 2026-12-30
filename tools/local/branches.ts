// Two made-up branches meet at different depths. In the shorter variant,
// the phone can draw the same ancestor as a sibling beside the first parent.
export function branches(short = false) {
  const parents = short ? ['BC', 'FG', 'H', '', '', '', '', 'FG'] : ['BC', 'D', 'E', 'FG', 'H', '', '', 'FG']
  const people = [...'ABCDEFGH'].map((id, i) => ({ id, name: 'Alias ' + id, parents: [...parents[i]] }))
  const lines = people.map(p => '0 @' + p.id + '@ INDI\n1 NAME ' + p.name)
  const groups = new Map<string, string[]>()
  for (const p of people) if (p.parents.length) {
    const key = p.parents.join('')
    groups.set(key, [...(groups.get(key) ?? []), p.id])
  }
  for (const [key, kids] of groups) {
    lines.push('0 @R' + key + '@ FAM', '1 HUSB @' + key[0] + '@')
    if (key[1]) lines.push('1 WIFE @' + key[1] + '@')
    for (const kid of kids) lines.push('1 CHIL @' + kid + '@')
  }
  const ged = (header: string) => Buffer.from(['0 HEAD', '1 GEDC', header, ...lines, '0 TRLR'].join('\n'))
  return [
    { ext: 'json', buffer: Buffer.from(JSON.stringify({ people })) },
    { ext: 'ged', buffer: ged('2 VERS 5.5.1\n2 FORM LINEAGE-LINKED\n1 CHAR UTF-8') },
    { ext: 'ged', buffer: ged('2 VERS 7.0') },
  ] as const
}
