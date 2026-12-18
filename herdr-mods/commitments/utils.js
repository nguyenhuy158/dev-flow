export function groupRows(rows, groups) {
  return lanes(rows, groups).filter((group) => group.rows.length > 0);
}

export function lanes(rows, groups) {
  return groups.map((group) => ({ ...group, rows: rows.filter((row) => group.states.includes(row.state)) }));
}

export function alertGroups(rows, groups) {
  return groupRows(rows, groups.filter((group) => group.alert));
}
