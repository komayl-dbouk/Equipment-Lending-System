import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog } from '../src/shared/ui/Dialog';
import { Field } from '../src/shared/ui/Field';
import { ErrorSummary } from '../src/shared/ui/Feedback';
import '../src/styles.css';
function Components() {
  const [open, setOpen] = useState(false);
  return <main className="page-content"><h1>Shared component checks</h1><button className="button" onClick={() => setOpen(true)}>Open a synthetic dialog example</button><Dialog open={open} title="Shared dialog example" onClose={() => setOpen(false)}><Field id="example-field" label="Example field" error="Example validation message"/><ErrorSummary><a href="#example-field">Example field needs attention</a></ErrorSummary></Dialog></main>;
}
createRoot(document.getElementById('root')!).render(<Components/>);
