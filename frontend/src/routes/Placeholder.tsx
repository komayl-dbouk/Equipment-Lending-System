import { Card, ResponsiveData } from '../shared/ui/DataDisplay';
import { EmptyState } from '../shared/ui/StatePanel';

export function Placeholder({ title, owner, description }: { title: string; owner: string; description: string }) {
  return <><header className="page-header"><p className="eyebrow">Staff workspace</p><h1>{title}</h1><p>{description}</p></header><ResponsiveData><Card><EmptyState title="Not implemented yet">{owner} will add the real records and permitted actions. This foundation does not call an API or show operational data.</EmptyState></Card></ResponsiveData></>;
}
