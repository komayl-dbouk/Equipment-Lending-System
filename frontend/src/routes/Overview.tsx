import { useState } from 'react';
import { Card } from '../shared/ui/DataDisplay';
import { Dialog } from '../shared/ui/Dialog';
import { Button, IconButton } from '../shared/ui/Button';
import { Field } from '../shared/ui/Field';
import { ErrorSummary, LiveNotice, StatusBadge } from '../shared/ui/Feedback';

export default function Overview() {
  const [open, setOpen] = useState(false);
  return <><header className="page-header"><p className="eyebrow">Staff workspace</p><h1>Overview</h1><p>Shared shell and accessible components are ready for feature teams. No operational data is connected.</p></header>
    <div className="overview-grid"><Card><h2>Foundation status</h2><p>Routes, responsive navigation, feedback states, and keyboard-safe dialogue behavior are available.</p><LiveNotice>Foundation loaded. No staff action has been performed.</LiveNotice></Card>
    <Card><h2>Component preview</h2><p className="muted">Synthetic examples only; they do not represent equipment, students, or loans.</p><div className="control-row"><StatusBadge>Available pattern</StatusBadge><StatusBadge tone="overdue">Attention pattern</StatusBadge><IconButton label="Preview icon action" onClick={() => setOpen(true)}>⋯</IconButton></div><Button onClick={() => setOpen(true)}>Open a synthetic dialog example</Button></Card></div>
    <Dialog open={open} title="Shared dialog example" onClose={() => setOpen(false)}><p>This is an accessibility-only component demonstration. It does not submit or change any record.</p><Field id="example-field" label="Example field" placeholder="No data is saved" error="Example validation message" /><ErrorSummary><a href="#example-field">Example field needs attention</a></ErrorSummary></Dialog>
  </>;
}
