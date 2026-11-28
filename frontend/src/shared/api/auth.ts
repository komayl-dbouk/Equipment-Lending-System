type Listener = () => void;
import { cache } from './cache';
let header: string | null = null;
let generation = 0;
const controllers = new Set<AbortController>();
const listeners = new Set<Listener>();
function notify() { listeners.forEach(listener => listener()); }
function basic(username: string, password: string): string {
  if (username.includes(':')) throw new Error('Staff username cannot contain a colon');
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = ''; bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return `Basic ${btoa(binary)}`;
}
export const auth = {
  subscribe(listener: Listener) { listeners.add(listener); return () => listeners.delete(listener); },
  signedIn: () => header !== null,
  generation: () => generation,
  set(username: string, password: string) { header = basic(username, password); generation++; notify(); },
  authorization: () => header,
  controller() { const controller = new AbortController(); controllers.add(controller); return controller; },
  release(controller: AbortController) { controllers.delete(controller); },
  clear() { generation++; controllers.forEach(controller => controller.abort()); controllers.clear(); cache.clear(); header = null; notify(); }
};
