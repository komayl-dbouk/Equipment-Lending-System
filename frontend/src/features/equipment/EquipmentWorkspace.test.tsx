import { expect, test } from 'vitest';
import { validateDraft } from './EquipmentWorkspace';

const valid = { inventoryCode: ' cam-01 ', name: ' Camera ', category: 'Media', description: '' };

test('equipment fields use backend raw maxima without inventing category or code patterns', () => {
  expect(validateDraft(valid)).toEqual({});
  expect(validateDraft({ ...valid, inventoryCode: 'x'.repeat(50), name: 'n'.repeat(120), category: 'c'.repeat(60), description: 'd'.repeat(1000) })).toEqual({});
  expect(validateDraft({ ...valid, inventoryCode: 'x'.repeat(51), name: 'n'.repeat(121), category: 'c'.repeat(61), description: 'd'.repeat(1001) })).toEqual({
    inventoryCode: 'Use at most 50 characters before trimming.', name: 'Use at most 120 characters before trimming.',
    category: 'Use at most 60 characters before trimming.', description: 'Use at most 1000 characters before trimming.'
  });
});

test('server decides whitespace normalization; empty and unsupported NUL still fail without changing the draft', () => {
  const draft = { ...valid, inventoryCode: '  ', name: '\0', category: '' };
  expect(validateDraft(draft)).toEqual({ name: 'Remove the unsupported character.', category: 'This field is required.' });
  expect(draft.inventoryCode).toBe('  ');
});
