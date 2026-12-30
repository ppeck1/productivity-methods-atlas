function createCatalog(records, categoryKey) {
  const categories = [...new Set(records.map(record => record[categoryKey]))].sort();
  const entries = records.map(record => ({
    record,
    searchText: Object.values(record).flat().join(" ").toLowerCase(),
  }));

  return {
    categories,
    total: records.length,
    select(query, category) {
      const text = query.trim().toLowerCase();
      return entries.filter(({record, searchText}) =>
        (category === "all" || record[categoryKey] === category) && searchText.includes(text),
      ).map(({record}) => record);
    },
  };
}
