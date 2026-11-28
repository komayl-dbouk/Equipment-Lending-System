import { render, screen } from '@testing-library/react';
import { Field } from './Field';
import { expect, test } from 'vitest';
test('links an error with its input accessibly', () => { render(<Field label="Asset tag" error="Use a valid tag" />); const input = screen.getByLabelText('Asset tag'); expect(input).toHaveAttribute('aria-invalid', 'true'); expect(input).toHaveAccessibleDescription('Use a valid tag'); });
