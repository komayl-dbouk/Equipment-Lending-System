import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { Dialog } from './Dialog';
function Example() { const [open, setOpen] = useState(false); return <><button onClick={() => setOpen(true)}>Open</button><Dialog open={open} title="Example" onClose={() => setOpen(false)}><p>Content</p></Dialog></>; }
test('restores focus to the opener after close', async () => { const user = userEvent.setup(); render(<Example />); const opener = screen.getByRole('button', { name: 'Open' }); await user.click(opener); expect(screen.getByRole('dialog')).toBeVisible(); await user.click(screen.getByRole('button', { name: 'Close' })); expect(opener).toHaveFocus(); });
