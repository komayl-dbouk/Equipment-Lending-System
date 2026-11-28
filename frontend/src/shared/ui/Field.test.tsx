import { render, screen } from '@testing-library/react';
import { Field } from './Field';
import { expect, test } from 'vitest';
test('links an error with its input accessibly', () => { render(<Field label="Asset tag" error="Use a valid tag" />); const input = screen.getByLabelText('Asset tag'); expect(input).toHaveAttribute('aria-invalid', 'true'); expect(input).toHaveAccessibleDescription('Use a valid tag'); });

test('a caller-supplied ID supports error links and keeps help plus error descriptions', () => {
  render(<><p id="tag-help">Find the tag on the equipment.</p>
    <Field id="asset-tag" label="Inventory tag" aria-describedby="tag-help" error="Enter a tag." /></>);
  const input = screen.getByLabelText('Inventory tag');
  expect(input).toHaveAttribute('id', 'asset-tag');
  expect(input.closest('label')).toHaveAttribute('for', 'asset-tag');
  expect(input).toHaveAccessibleDescription('Find the tag on the equipment. Enter a tag.');
});
