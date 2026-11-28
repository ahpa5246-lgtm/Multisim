const actionTypes = new Set(['click', 'fill', 'text', 'disabled', 'numeric-csv']);

const bounded = (value, size) => typeof value === 'string' && value.trim().length > 0 && value.length <= size;
const isAssertion = step => ['text', 'disabled', 'numeric-csv'].includes(step.action);

export function validateSuite(suite) {
  if (!bounded(suite?.id, 100) || !Array.isArray(suite.cases) || suite.cases.length < 1 || suite.cases.length > 20) {
    throw new Error('The verifier needs a named suite containing one to twenty cases.');
  }
  for (const entry of suite.cases) {
    if (!bounded(entry?.name, 200) || !Array.isArray(entry.steps) || !entry.steps.length || entry.steps.length > 12) {
      throw new Error('Each check needs a name and one to twelve steps.');
    }
    let hasAssertion = false;
    for (const step of entry.steps) {
      if (!actionTypes.has(step?.action) || !bounded(step.selector, 200)) throw new Error('Invalid verifier step.');
      hasAssertion ||= isAssertion(step);
      if (step.action === 'fill' && (typeof step.value !== 'string' || step.value.length > 2000)) {
        throw new Error('Fill requires a short string.');
      }
      if (step.action === 'text' && !bounded(step.includes, 500)) throw new Error('Text assertion requires an expected value.');
      if (step.action === 'numeric-csv') {
        if (!Array.isArray(step.columns) || !step.columns.length || step.columns.length > 16 ||
            step.columns.some(column => !bounded(column, 80) || /[,\r\n]/.test(column)) ||
            !Array.isArray(step.rows) || !step.rows.length || step.rows.length > 1000 ||
            step.rows.some(row => !Array.isArray(row) || row.length !== step.columns.length ||
              row.some(value => !Number.isFinite(value))) || !Number.isFinite(step.tolerance) || step.tolerance < 0) {
          throw new Error('CSV checks require a bounded numeric reference dataset and an absolute tolerance.');
        }
      }
    }
    if (!hasAssertion) throw new Error('Every case must check an observable result.');
  }
  return suite;
}

export function compareNumericCsv(csv, reference) {
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (lines.shift() !== reference.columns.join(',') || lines.length !== reference.rows.length) return false;
  return lines.every((line, index) => {
    const fields = line.split(',');
    return fields.length === reference.columns.length && fields.every((field, column) => {
      const value = field.trim();
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return false;
      const numeric = Number(value);
      return Number.isFinite(numeric) && Math.abs(numeric - reference.rows[index][column]) <= reference.tolerance;
    });
  });
}
