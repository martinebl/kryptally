import { describe, it, expect } from 'vitest';
import type { CustomImporterConfig } from '$lib/types';
import type { ConfigIssue } from '$lib/importers/custom/validate-config';
import { emptyConfig } from '$lib/importers/custom/editor-helpers';
import { checklist, editorStatus, isGentle, sectionState, visibleIssues } from '$lib/importers/custom/editor-status';

const missing: ConfigIssue = { sev: 'error', kind: 'missing', section: 'format', message: 'Give the importer a name.' };
const invalid: ConfigIssue = { sev: 'error', kind: 'invalid', section: 'format', message: 'Name taken.' };
const warning: ConfigIssue = { sev: 'warn', section: 'columns', message: 'Not in sample.' };

describe('isGentle', () => {
  it('is gentle only for a brand-new importer until Save is tried', () => {
    expect(isGentle('new', false)).toBe(true);
    expect(isGentle('new', true)).toBe(false);
    expect(isGentle('edit', false)).toBe(false);
    expect(isGentle('duplicate', false)).toBe(false);
  });
});

describe('visibleIssues', () => {
  it('hides missing errors while gentle, never invalid errors or warnings', () => {
    expect(visibleIssues([missing, invalid, warning], true)).toEqual([invalid, warning]);
    expect(visibleIssues([missing, invalid, warning], false)).toEqual([missing, invalid, warning]);
  });
});

describe('sectionState', () => {
  it('shows problems first, then warnings, then a to-do, else done', () => {
    expect(sectionState([missing, invalid], false, 'format')).toEqual({ tone: 'problems', count: 2 });
    expect(sectionState([missing, warning], true, 'columns')).toEqual({ tone: 'warnings', count: 1 });
    expect(sectionState([missing], true, 'format')).toEqual({ tone: 'todo', count: 1 });
    expect(sectionState([missing], true, 'type')).toEqual({ tone: 'done', count: 0 });
  });
});

describe('checklist', () => {
  const named: CustomImporterConfig = { ...emptyConfig('c'), name: 'N' };

  it('ticks off what is filled in', () => {
    const items = checklist(named, []);
    expect(items.map((i) => [i.label, i.done, i.section])).toEqual([
      ['A name', true, 'format'],
      ['At least one date format', true, 'format'],
      ['Columns for Date, Asset and Amount', false, 'columns'],
      ['Where the transaction type comes from', true, 'type'],
    ]);
  });

  it('asks for the currency once a value column is mapped', () => {
    const priced = { ...named, columns: { ...named.columns, total: 'T' } };
    const issue: ConfigIssue = { sev: 'error', kind: 'missing', section: 'currencies', message: 'x' };
    expect(checklist(priced, [issue]).at(-1)).toEqual({ label: 'The currency values are in', done: false, section: 'currencies' });
  });
});

describe('editorStatus', () => {
  it('reports problems when errors are shown', () => {
    expect(editorStatus([invalid, warning], [invalid, warning], [])).toMatchObject({ tone: 'problems', errors: 1, warnings: 1 });
  });

  it('reports a to-do while gentle with missing items left', () => {
    const items = [{ label: 'A', done: true, section: 'format' as const }, { label: 'B', done: false, section: 'type' as const }];
    expect(editorStatus([missing], [], items)).toMatchObject({ tone: 'todo', done: 1, total: 2 });
  });

  it('reports ready, with or without warnings', () => {
    expect(editorStatus([warning], [warning], [])).toMatchObject({ tone: 'warnings', warnings: 1 });
    expect(editorStatus([], [], [])).toMatchObject({ tone: 'ready' });
  });
});
