// Compact constructors keep the curated taxonomy readable. Each family has ten
// mechanisms and five applicable surfaces; their product is 50 hypotheses.
export const C = (id, label, surface, requires) => ({ id, label, surface, requires });

export const P = (id, title, mechanism, check, signal, control, kill, cwe, requires) => ({
  id, title, mechanism, check, signal, control, kill, cwe, requires,
});

export const F = (id, code, title, summary, sources, contexts, patterns) => ({
  id, code, title, summary, sources, contexts, patterns,
});
