/**
 * Just enough of a browser page to run the real app in Node, with React, Leaflet and the cluster layer:
 * the element tree, events, storage and a layout that knows one thing, that an element under
 * "hidden" has no size. Import this file before anything that imports React or Leaflet.
 */
import { readFileSync } from 'node:fs';

type Listener = { type: string; run: (event: any) => void; capture: boolean };

const WIDTH = 1000;
const HEIGHT = 800;

class Target {
  private listeners: Listener[] = [];
  addEventListener(type: string, run: Listener['run'], options?: boolean | { capture?: boolean }): void {
    this.listeners.push({ type, run, capture: typeof options === 'object' ? Boolean(options?.capture) : Boolean(options) });
  }
  removeEventListener(type: string, run: Listener['run'], options?: boolean | { capture?: boolean }): void {
    const capture = typeof options === 'object' ? Boolean(options?.capture) : Boolean(options);
    this.listeners = this.listeners.filter((l) => l.type !== type || l.run !== run || l.capture !== capture);
  }
  fire(event: any, capture: boolean): void {
    event.currentTarget = this;
    for (const l of [...this.listeners]) if (l.type === event.type && l.capture === capture) l.run.call(this, event);
  }
}

class Node extends Target {
  childNodes: any[] = [];
  parentNode: any = null;
  nodeValue: string | null = null;
  constructor(readonly nodeType: number, readonly nodeName: string, readonly ownerDocument: any) {
    super();
  }
  get firstChild(): any { return this.childNodes[0] ?? null; }
  get lastChild(): any { return this.childNodes[this.childNodes.length - 1] ?? null; }
  get nextSibling(): any { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
  get textContent(): string { return this.nodeType === 3 ? (this.nodeValue ?? '') : this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(text: string) {
    for (const c of [...this.childNodes]) this.removeChild(c);
    if (text !== '') this.appendChild(this.ownerDocument.createTextNode(text));
  }
  appendChild(child: any): any { return this.insertBefore(child, null); }
  insertBefore(child: any, before: any): any {
    if (child.nodeType === 11) {
      for (const c of [...child.childNodes]) this.insertBefore(c, before);
      return child;
    }
    child.parentNode?.removeChild(child);
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child: any): any {
    const at = this.childNodes.indexOf(child);
    if (at < 0) throw new Error('removeChild: not a child of this node');
    this.childNodes.splice(at, 1);
    child.parentNode = null;
    return child;
  }
  contains(node: any): boolean {
    for (let n = node; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  get isConnected(): boolean { return this.ownerDocument.contains(this); }
  all(test: (element: any) => boolean): any[] {
    return this.children.flatMap((c) => [...(test(c) ? [c] : []), ...c.all(test)]);
  }
  get children(): any[] { return this.childNodes.filter((c) => c.nodeType === 1); }
  getElementsByTagName(name: string): any[] { return this.all((e) => e.tagName === name.toUpperCase()); }
  getElementsByClassName(name: string): any[] { return this.all((e) => e.className.split(/\s+/).includes(name)); }
}

class Element extends Node {
  readonly tagName: string;
  readonly namespaceURI = 'http://www.w3.org/1999/xhtml';
  readonly attributes: Record<string, string> = {};
  readonly style: Record<string, unknown> = {
    transform: '', transition: '',
    setProperty(name: string, value: string) { this[name] = value; },
  };
  innerHTML = '';
  _leaflet_id?: number;
  private picked = false;
  private field = '';

  constructor(name: string, doc: any) {
    super(1, name.toUpperCase(), doc);
    this.tagName = name.toUpperCase();
  }
  get className(): string { return this.attributes.class ?? ''; }
  set className(value: string) { this.attributes.class = value; }
  setAttribute(name: string, value: unknown): void { this.attributes[name] = String(value); }
  getAttribute(name: string): string | null { return this.attributes[name] ?? null; }
  removeAttribute(name: string): void { delete this.attributes[name]; }
  get selected(): boolean { return this.picked; }
  set selected(on: boolean) {
    // Choosing one option lets go of the others.
    if (on) for (const o of this.parentNode?.options ?? []) o.picked = false;
    this.picked = on;
  }
  get type(): string { return this.attributes.type ?? (this.tagName === 'SELECT' ? 'select-one' : ''); }
  get options(): any[] { return this.all((e) => e.tagName === 'OPTION'); }
  get value(): string {
    if (this.tagName === 'SELECT') return this.options.find((o) => o.selected)?.attributes.value ?? '';
    return this.tagName === 'OPTION' ? (this.attributes.value ?? this.textContent) : this.field;
  }
  set value(next: string) {
    if (this.tagName === 'SELECT') for (const o of this.options) o.selected = o.attributes.value === next;
    else if (this.tagName === 'OPTION') this.attributes.value = next;
    else this.field = next;
  }
  private get laidOut(): boolean {
    for (let n: any = this; n; n = n.parentNode) if (n.className?.split(/\s+/).includes('hidden')) return false;
    return this.isConnected;
  }
  get clientWidth(): number { return this.laidOut ? WIDTH : 0; }
  get clientHeight(): number { return this.laidOut ? HEIGHT : 0; }
  get offsetWidth(): number { return this.clientWidth; }
  get offsetHeight(): number { return this.clientHeight; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; }
  /** A canvas that takes every drawing call and shows nothing. */
  getContext(): object { return new Proxy({}, { get: (t: any, key) => t[key] ?? (() => undefined), set: (t: any, key, v) => { t[key] = v; return true; } }); }
  focus(): void { this.ownerDocument.activeElement = this; }
  blur(): void { this.ownerDocument.activeElement = this.ownerDocument.body; }
}

class Document extends Node {
  readonly documentElement: any;
  readonly body: any;
  activeElement: any;
  defaultView: any = globalThis;
  readonly oninput = null;
  constructor() {
    super(9, '#document', null);
    this.documentElement = this.appendChild(this.createElement('html'));
    this.body = this.documentElement.appendChild(this.createElement('body'));
    this.activeElement = this.body;
  }
  createElement(name: string): any { return new Element(name, this); }
  createElementNS(_: string, name: string): any { return new Element(name, this); }
  createDocumentFragment(): any { return new Node(11, '#document-fragment', this); }
  createTextNode(text: string): any {
    const node = new Node(3, '#text', this);
    node.nodeValue = text;
    return node;
  }
}

function send(target: any, type: string, more: Record<string, unknown> = {}): void {
  const event: any = {
    type, target, bubbles: true, cancelable: true, defaultPrevented: false, timeStamp: Date.now(), button: 0,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.stopped = true; },
    ...more,
  };
  const path: any[] = [];
  for (let n = target; n; n = n.parentNode) path.push(n);
  path.push(windowEvents);
  for (const node of [...path].reverse()) if (!event.stopped) node.fire(event, true);
  for (const node of path) if (!event.stopped) node.fire(event, false);
}

const doc: any = new Document();
const windowEvents = new Target();
const places = readFileSync(new URL('../../public/places.json', import.meta.url), 'utf8');
const resizeObservers = new Set<{ run: () => void; size: string; element: any }>();

/** What the page can be asked about, and what a test can set before it opens the app. */
export const browser = {
  stored: {} as Record<string, string>,
  position: null as null | { latitude: number; longitude: number },
  url: '',
  width: WIDTH,
};

const globals: Record<string, unknown> = {
  window: globalThis,
  document: doc,
  Element,
  HTMLElement: Element,
  HTMLIFrameElement: class {},
  IS_REACT_ACT_ENVIRONMENT: true,
  addEventListener: windowEvents.addEventListener.bind(windowEvents),
  removeEventListener: windowEvents.removeEventListener.bind(windowEvents),
  requestAnimationFrame: (run: (time: number) => void) => setTimeout(() => run(Date.now()), 5),
  cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  getComputedStyle: () => ({ position: 'relative' }),
  innerHeight: HEIGHT,
  devicePixelRatio: 1,
  screen: {},
  WebKitCSSMatrix: class { m11 = 1; },
  navigator: {
    platform: '', userAgent: 'test',
    geolocation: { getCurrentPosition: (done: (p: object) => void) => done({ coords: browser.position }) },
  },
  localStorage: {
    getItem: (key: string) => browser.stored[key] ?? null,
    setItem: (key: string, value: string) => { browser.stored[key] = value; },
  },
  history: { replaceState: (_: unknown, __: string, url: string) => { browser.url = url; } },
  fetch: async () => ({ ok: true, json: async () => JSON.parse(places) }),
  ResizeObserver: class {
    private entry: { run: () => void; size: string; element: any } | null = null;
    constructor(private readonly run: () => void) {}
    observe(element: any) {
      this.entry = { run: this.run, size: '', element };
      resizeObservers.add(this.entry);
    }
    disconnect() { if (this.entry) resizeObservers.delete(this.entry); }
  },
};
for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
Object.defineProperty(globalThis, 'innerWidth', { get: () => browser.width, configurable: true });

/** Opens the app at an address such as "?view=list" and waits until the data is there. */
export async function open(search: string) {
  Object.defineProperty(globalThis, 'location', { value: { search, pathname: '/', origin: 'https://example.test' }, configurable: true });
  const React = (await import('react')).default;
  const { createRoot } = await import('react-dom/client');
  const L = (await import('leaflet')).default;
  Object.defineProperty(globalThis, 'L', { value: L, configurable: true });
  const { App } = await import('../../src/App');

  let map: any = null;
  L.Map.addInitHook(function (this: any) { map = this; });
  const box = doc.body.appendChild(doc.createElement('div'));
  const root = createRoot(box);
  const act = (run: () => unknown) =>
    React.act(async () => {
      await run();
      for (const o of resizeObservers) {
        const size = `${o.element.clientWidth}x${o.element.clientHeight}`;
        if (size !== o.size) o.run();
        o.size = size;
      }
    });
  const wait = (ms: number) => act(() => new Promise((done) => setTimeout(done, ms)));

  await act(() => root.render(React.createElement(App)));
  await wait(250);
  return {
    box,
    wait,
    map: () => map,
    text: () => box.textContent as string,
    /** The first element with this tag whose text or label contains the words. */
    find: (tag: string, words: string) =>
      box.all((e: any) => e.tagName === tag.toUpperCase() && (e.textContent.includes(words) || e.attributes['aria-label']?.includes(words)))[0],
    click: (element: any) => act(() => send(element, 'click')),
    choose: (element: any, value: string) => act(() => { element.value = value; send(element, 'change'); }),
    type: (element: any, text: string) =>
      act(() => {
        // Past the setter with which React watches the field, as the browser does.
        Object.getOwnPropertyDescriptor(Element.prototype, 'value')!.set!.call(element, text);
        send(element, 'input');
      }),
    /** Another tab changed the storage. */
    storageChanged: (key: string) => act(() => windowEvents.fire({ type: 'storage', key }, false)),
    close: () => act(() => root.unmount()),
  };
}
