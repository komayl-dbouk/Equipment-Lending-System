import { cache } from './cache';

let header: string | null = null;
let verified = false;
let generation = 0;
const controllers = new Set<AbortController>();
const listeners = new Set<() => void>();
function notify() { listeners.forEach(listener => listener()); }
function basic(username: string, password: string): string {
  if (!username || !password || username.includes(':')) throw new Error('Invalid staff credential format');
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return `Basic ${btoa(binary)}`;
}
export const auth = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  signedIn: () => verified,
  generation: () => generation,
  begin(username: string, password: string) {
    this.clear();
    header = basic(username, password);
    return generation;
  },
  confirm(ticket: number) {
    if (generation !== ticket || !header) throw new DOMException('Access attempt superseded', 'AbortError');
    verified = true;
    notify();
  },
  authorization: () => header,
  controller() { const controller = new AbortController(); controllers.add(controller); return controller; },
  release(controller: AbortController) { controllers.delete(controller); },
  clear() {
    generation++;
    controllers.forEach(controller => controller.abort());
    controllers.clear();
    cache.clear();
    header = null;
    verified = false;
    notify();
  }
};
