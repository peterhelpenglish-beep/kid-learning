class FakeEl {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.parent = null;
    this.listeners = {};
    this.classes = new Set();
    this.style = { setProperty() {} };
    this.dataset = {};
    this.attrs = {};
    this.textContent = '';
    this.disabled = false;
    const cls = this.classes;
    this.classList = {
      add: (c) => cls.add(c),
      remove: (c) => cls.delete(c),
      contains: (c) => cls.has(c),
      toggle: (c, force) => {
        const on = force === undefined ? !cls.has(c) : Boolean(force);
        if (on) cls.add(c); else cls.delete(c);
        return on;
      },
    };
  }

  get className() { return [...this.classes].join(' '); }

  set className(value) {
    this.classes.clear();
    String(value).split(/\s+/).filter(Boolean).forEach((c) => this.classes.add(c));
  }

  get innerHTML() { return this.html || ''; }

  set innerHTML(value) {
    this.html = String(value);
    this.children.forEach((c) => { c.parent = null; });
    this.children = [];
  }

  append(...nodes) {
    nodes.forEach((n) => { n.parent = this; this.children.push(n); });
  }

  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }

  querySelector(selector) { return findAll(this, selector.slice(1)).find((n) => n !== this) || null; }

  setAttribute(k, v) { this.attrs[k] = String(v); }

  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }

  fire(type, extra = {}) {
    const event = { type, pointerId: 1, clientX: 5, clientY: 5, preventDefault() {}, ...extra };
    (this.listeners[type] || []).forEach((fn) => fn(event));
  }

  getBoundingClientRect() { return { left: 0, right: 100, top: 0, bottom: 100, width: 100, height: 100 }; }
}

export function installFakeDom() {
  const prev = globalThis.document;
  globalThis.document = { createElement: (tag) => new FakeEl(tag) };
  return () => {
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
  };
}

export function findAll(root, className, out = []) {
  if (root.classes && root.classes.has(className)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, className, out));
  return out;
}

export function makeContainer() {
  return new FakeEl('div');
}
