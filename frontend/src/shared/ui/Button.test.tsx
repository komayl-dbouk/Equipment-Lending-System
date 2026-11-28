import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { IconButton } from './Button';

test('pending icon actions cannot fire and become available after completion', async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  const { rerender } = render(<IconButton label="Save changes" pending onClick={action} />);
  const button = screen.getByRole('button', { name: 'Save changes' });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('aria-busy', 'true');
  expect(button).not.toHaveAttribute('pending');
  await user.click(button);
  expect(action).not.toHaveBeenCalled();
  rerender(<IconButton label="Save changes" onClick={action} />);
  expect(button).toBeEnabled();
  expect(button).not.toHaveAttribute('aria-busy');
  await user.click(button);
  expect(action).toHaveBeenCalledTimes(1);
  rerender(<IconButton label="Save changes" disabled onClick={action} />);
  await user.click(button);
  expect(action).toHaveBeenCalledTimes(1);
});
