import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { defaultRegistry, validateDocument, type Diagnostic, type Severity } from '../../../src/index';
import { fixtures, type Fixture } from '../../../src/fixtures';
import { BlockPage } from '../../../src/react/index';
import { findBlockOffset, lineOf, offsetOfLine } from '../lib/json-position';
import { stressTools } from '../lib/stress';
import './workbench.css';

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const resolveMedia = (src: string) => (/^(https?:|data:|\/)/.test(src) ? src : BASE + src);

const MOBILE_WIDTHS = [320, 375, 414] as const;
const DESKTOP_WIDTHS = [1024, 1280, 1440] as const;
const FRAME_HEIGHT = 680;

const KIND_LABEL: Record<Fixture['kind'], string> = { baseline: 'Baseline', stress: 'Stress', broken: 'Broken', legacy: 'Legacy' };
const SEVERITY_LABEL: Record<Severity, string> = { error: 'Errors', warning: 'Warnings', info: 'Notes' };

const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

function encodeShare(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeShare(value: string): string | undefined {
  try {
    const bin = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return undefined;
  }
}

function serverState(): { slug: string; text: string; shared: boolean } {
  const fallback = fixtures[0]!;
  return { slug: fallback.slug, text: pretty(fallback.document), shared: false };
}

/** Read the fixture from ?fixture=, a #doc= share link or the last session (browser only). */
function clientState(): { slug: string; text: string; shared: boolean } {
  const fallback = fixtures[0]!;
  const params = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const shared = hash.get('doc');
  const slug = params.get('fixture') ?? hash.get('fixture') ?? storageGet('cbw-fixture') ?? fallback.slug;
  const fixture = fixtures.find((f) => f.slug === slug) ?? fallback;
  if (shared) {
    const text = decodeShare(shared);
    if (text) return { slug: fixture.slug, text, shared: true };
  }
  return { slug: fixture.slug, text: storageGet(`cbw-draft:${fixture.slug}`) ?? pretty(fixture.document), shared: false };
}

/** A preview frame that renders the page at a fixed CSS width and scales it to fit. */
function DeviceFrame({
  label,
  width,
  children,
  fit,
  scrollRef,
}: {
  label: string;
  width: number;
  children: React.ReactNode;
  fit: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
}) {
  const figure = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = figure.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    const update = () => {
      const stacked = host.clientWidth < 760;
      // Side by side, the phone gives up a little size so the desktop frame stays legible.
      const available = fit ? el.clientWidth : stacked ? host.clientWidth - 16 : host.clientWidth * 0.36;
      setScale(Math.min(fit || stacked ? 1 : 0.85, Math.max(0.2, available / width)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(host);
    return () => ro.disconnect();
  }, [width, fit]);
  return (
    <figure ref={figure} className={`wb-device ${fit ? 'wb-device--desktop' : 'wb-device--mobile'}`}>
      <figcaption className="wb-device__caption">
        <span className="wb-device__dot" aria-hidden="true" />
        {label}
        <span className="wb-device__size">
          {width}px{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''}
        </span>
      </figcaption>
      <div className="wb-device__outer" style={{ height: FRAME_HEIGHT, ...(fit ? {} : { width: Math.floor(width * scale) }) }}>
        <div
          ref={scrollRef}
          className="wb-device__screen"
          data-preview-width={width}
          style={{ width, height: FRAME_HEIGHT / scale, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: 'top left' }}
        >
          {children}
        </div>
      </div>
    </figure>
  );
}

export default function Workbench() {
  const [boot, setBoot] = useState(serverState);
  const [mounted, setMounted] = useState(false);
  const [slug, setSlug] = useState(boot.slug);
  const [text, setText] = useState(boot.text);

  // Server HTML always shows the first fixture; restore the visitor's state after hydration.
  useEffect(() => {
    const state = clientState();
    setBoot(state);
    setSlug(state.slug);
    setText(state.text);
    setMounted(true);
  }, []);
  const [mode, setMode] = useState<'editor' | 'published'>('editor');
  const [mobileWidth, setMobileWidth] = useState<number>(375);
  const [desktopWidth, setDesktopWidth] = useState<number>(1280);
  const [selected, setSelected] = useState<number | undefined>();
  const [tab, setTab] = useState<'json' | 'outline'>('json');
  const [filter, setFilter] = useState<Severity | 'all'>('all');
  const [toast, setToast] = useState<string>();
  const [insertOpen, setInsertOpen] = useState(false);

  const editor = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const mobileScroll = useRef<HTMLDivElement>(null);
  const desktopScroll = useRef<HTMLDivElement>(null);

  const deferred = useDeferredValue(text);
  const { result, timing } = useMemo(() => {
    const t0 = performance.now();
    const r = validateDocument(deferred);
    return { result: r, timing: performance.now() - t0 };
  }, [deferred]);

  const fixture = fixtures.find((f) => f.slug === slug) ?? fixtures[0]!;
  const dirty = text !== pretty(fixture.document);

  // Persist drafts per fixture.
  useEffect(() => {
    if (!mounted) return;
    storageSet('cbw-fixture', slug);
    storageSet(`cbw-draft:${slug}`, dirty ? text : null);
  }, [slug, text, dirty, mounted]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // Allow other parts of the page (the stress gallery) to load a fixture.
  useEffect(() => {
    const onLoad = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      const f = fixtures.find((x) => x.slug === next);
      if (f) loadFixture(f);
    };
    window.addEventListener('cbw:load-fixture', onLoad);
    return () => window.removeEventListener('cbw:load-fixture', onLoad);
  });

  const loadFixture = (f: Fixture) => {
    setSlug(f.slug);
    setText(storageGet(`cbw-draft:${f.slug}`) ?? pretty(f.document));
    setSelected(undefined);
    setFilter('all');
    if (window.location.hash.includes('doc=')) history.replaceState(null, '', window.location.pathname + window.location.search + '#workbench');
  };

  const parsed = useMemo(() => {
    try {
      const v = JSON.parse(text);
      return v && typeof v === 'object' && Array.isArray(v.blocks) ? (v as { blocks: unknown[] } & Record<string, unknown>) : undefined;
    } catch {
      return undefined;
    }
  }, [text]);

  const update = (fn: (doc: any) => any, message?: string) => {
    if (!parsed) {
      setToast('Fix the JSON syntax first');
      return;
    }
    setText(pretty(fn(structuredClone(parsed))));
    if (message) setToast(message);
  };

  const parseError = result.diagnostics.find((d) => d.code === 'json/parse');
  const lineCount = useMemo(() => text.split('\n').length, [text]);

  const jumpToBlock = useCallback(
    (index: number) => {
      setSelected(index);
      const offset = findBlockOffset(text, index);
      const ta = editor.current;
      if (offset !== undefined && ta && tab === 'json') {
        const line = lineOf(text, offset);
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(offset, offset);
        ta.scrollTop = Math.max(0, (line - 4) * 20.8);
      }
    },
    [text, tab],
  );

  // Scroll both previews to the selected block.
  useEffect(() => {
    if (selected === undefined) return;
    for (const ref of [mobileScroll, desktopScroll]) {
      const screen = ref.current;
      const el = screen?.querySelector<HTMLElement>(`[data-block-index="${selected}"]`);
      if (screen && el) screen.scrollTo({ top: Math.max(0, el.offsetTop - 16), behavior: 'smooth' });
    }
  }, [selected, mobileWidth, desktopWidth]);

  const jumpToLine = (line: number, column = 1) => {
    const ta = editor.current;
    if (!ta) return;
    setTab('json');
    const offset = offsetOfLine(text, line) + column - 1;
    requestAnimationFrame(() => {
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(offset, offset + 1);
      ta.scrollTop = Math.max(0, (line - 4) * 20.8);
    });
  };

  const onDiagnosticClick = (d: Diagnostic) => {
    if (d.line) jumpToLine(d.line, d.column);
    else if (d.blockIndex !== undefined) jumpToBlock(d.blockIndex);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const ta = e.currentTarget;
      const { selectionStart: s, selectionEnd: end } = ta;
      const next = `${text.slice(0, s)}  ${text.slice(end)}`;
      setText(next);
      requestAnimationFrame(() => ta.setSelectionRange(s + 2, s + 2));
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      format();
    }
  };

  const format = () => {
    try {
      setText(pretty(JSON.parse(text)));
      setToast('Formatted');
    } catch {
      setToast('Cannot format: the JSON has a syntax error');
    }
  };

  const copy = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setToast(message);
    } catch {
      setToast('Clipboard is not available here');
    }
  };

  const share = () => {
    const url = `${window.location.origin}${window.location.pathname}#doc=${encodeShare(text)}`;
    history.replaceState(null, '', url);
    void copy(url, 'Share link copied');
  };

  const download = () => {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}${dirty ? '-edited' : ''}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const reset = () => {
    setText(pretty(fixture.document));
    setSelected(undefined);
    setToast('Fixture restored');
  };

  const insert = (type: string) => {
    setInsertOpen(false);
    const def = defaultRegistry.get(type);
    const block = def
      ? { type, id: `${type}-${Date.now().toString(36).slice(-4)}`, ...(structuredClone(def.example) as object) }
      : { type, id: `${type}-${Date.now().toString(36).slice(-4)}`, quote: 'A block from a newer schema.' };
    const at = selected !== undefined ? selected + 1 : parsed?.blocks.length ?? 0;
    update((doc) => {
      doc.blocks.splice(at, 0, block);
      return doc;
    }, `Inserted ${def?.label ?? type}`);
    setSelected(at);
  };

  const move = (index: number, delta: number) => {
    const to = index + delta;
    update((doc) => {
      if (to < 0 || to >= doc.blocks.length) return doc;
      const [b] = doc.blocks.splice(index, 1);
      doc.blocks.splice(to, 0, b);
      return doc;
    });
    setSelected(Math.max(0, Math.min(to, (parsed?.blocks.length ?? 1) - 1)));
  };

  const remove = (index: number) => {
    update((doc) => {
      doc.blocks.splice(index, 1);
      return doc;
    }, 'Block removed');
    setSelected(undefined);
  };

  const duplicate = (index: number) => {
    update((doc) => {
      const copyOf = structuredClone(doc.blocks[index]);
      if (copyOf && typeof copyOf === 'object' && typeof copyOf.id === 'string') copyOf.id = `${copyOf.id}-copy`;
      doc.blocks.splice(index + 1, 0, copyOf);
      return doc;
    }, 'Block duplicated');
    setSelected(index + 1);
  };

  const applyStress = (id: string) => {
    const tool = stressTools.find((t) => t.id === id)!;
    if (tool.text) {
      setText(tool.text(text));
      setToast(tool.label);
      return;
    }
    update((doc) => tool.apply!(doc), tool.label);
  };

  const visible = result.diagnostics.filter((d) => filter === 'all' || d.severity === filter);
  const rendered = result.blocks.filter((b) => b.status === 'valid' || b.status === 'warning').length;
  const fallbacks = result.blocks.length - rendered;
  const kinds = ['baseline', 'stress', 'broken', 'legacy'] as const;

  const preview = (
    <BlockPage result={result} mode={mode} resolveMedia={resolveMedia} selectedIndex={selected} onSelectBlock={jumpToBlock} />
  );

  return (
    <div className="wb" data-mode={mode}>
      <div className="wb-toolbar">
        <div className="wb-fixtures" role="group" aria-label="Seeded fixtures">
          {kinds.map((kind) => (
            <div key={kind} className="wb-fixtures__group">
              <span className={`wb-fixtures__kind wb-kind--${kind}`}>{KIND_LABEL[kind]}</span>
              {fixtures
                .filter((f) => f.kind === kind)
                .map((f) => (
                  <button
                    key={f.slug}
                    type="button"
                    className="wb-chip"
                    aria-pressed={f.slug === slug}
                    title={f.notes}
                    onClick={() => loadFixture(f)}
                  >
                    {f.title}
                    {mounted && f.slug !== slug && storageGet(`cbw-draft:${f.slug}`) ? <span className="wb-chip__dot" title="Has unsaved edits" /> : null}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>

      <p className="wb-notes">
        <strong>{fixture.title}.</strong> {fixture.notes}{' '}
        <code className="wb-notes__file">
          fixtures/v{fixture.version}/{fixture.slug}.json
        </code>
        {dirty && <span className="wb-notes__dirty">edited</span>}
      </p>

      <div className="wb-grid">
        <section className="wb-panel wb-panel--source" aria-label="Source">
          <div className="wb-tabs" role="tablist">
            <button role="tab" type="button" aria-selected={tab === 'json'} onClick={() => setTab('json')}>
              JSON
            </button>
            <button role="tab" type="button" aria-selected={tab === 'outline'} onClick={() => setTab('outline')}>
              Blocks <span className="wb-tabs__count">{result.blocks.length}</span>
            </button>
            <div className="wb-tabs__actions">
              <div className="wb-menu">
                <button type="button" className="wb-btn wb-btn--accent" aria-expanded={insertOpen} onClick={() => setInsertOpen((v) => !v)}>
                  + Insert
                </button>
                {insertOpen && (
                  <div className="wb-menu__list" role="menu">
                    {defaultRegistry.list().map((def) => (
                      <button key={def.type} role="menuitem" type="button" onClick={() => insert(def.type)}>
                        <strong>{def.label}</strong>
                        <span>{def.description}</span>
                      </button>
                    ))}
                    <button role="menuitem" type="button" onClick={() => insert('testimonial')}>
                      <strong>Unknown block</strong>
                      <span>A “testimonial” from a newer schema, to test fallbacks.</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {tab === 'json' ? (
            <div className="wb-editor">
              <div className="wb-editor__gutter" ref={gutter} aria-hidden="true">
                {Array.from({ length: lineCount }, (_, i) => (
                  <span key={i} className={parseError?.line === i + 1 ? 'is-error' : undefined}>
                    {i + 1}
                  </span>
                ))}
              </div>
              <textarea
                ref={editor}
                className="wb-editor__input"
                value={text}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                aria-label="Fixture JSON"
                aria-invalid={Boolean(parseError)}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                onScroll={(e) => {
                  if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
                }}
              />
            </div>
          ) : (
            <ol className="wb-outline">
              {result.blocks.length === 0 && <li className="wb-empty">No blocks. Use “+ Insert” to add one.</li>}
              {result.blocks.map((b) => (
                <li key={`${b.id}-${b.index}`} className={`wb-outline__item${selected === b.index ? ' is-selected' : ''}`}>
                  <button type="button" className="wb-outline__main" onClick={() => jumpToBlock(b.index)}>
                    <span className={`wb-status wb-status--${b.status}`} title={b.status} />
                    <span className="wb-outline__type">{b.definition?.label ?? b.type ?? 'no type'}</span>
                    <code className="wb-outline__id">#{b.id}</code>
                    {b.diagnostics.length > 0 && <span className="wb-outline__n">{b.diagnostics.length}</span>}
                  </button>
                  <span className="wb-outline__tools">
                    <button type="button" aria-label="Move up" disabled={b.index === 0 || !parsed} onClick={() => move(b.index, -1)}>
                      ↑
                    </button>
                    <button type="button" aria-label="Move down" disabled={b.index === result.blocks.length - 1 || !parsed} onClick={() => move(b.index, 1)}>
                      ↓
                    </button>
                    <button type="button" aria-label="Duplicate" disabled={!parsed} onClick={() => duplicate(b.index)}>
                      ⧉
                    </button>
                    <button type="button" aria-label="Remove" disabled={!parsed} onClick={() => remove(b.index)}>
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ol>
          )}

          <div className="wb-source-actions">
            <button type="button" className="wb-btn" onClick={format}>
              Format
            </button>
            <button type="button" className="wb-btn" onClick={() => copy(text, 'JSON copied')}>
              Copy
            </button>
            <button type="button" className="wb-btn" onClick={download}>
              Download
            </button>
            <button type="button" className="wb-btn" onClick={share}>
              Share link
            </button>
            <button type="button" className="wb-btn" onClick={reset} disabled={!dirty}>
              Reset
            </button>
          </div>

          <div className="wb-stress">
            <p className="wb-label">Stress it</p>
            <div className="wb-stress__list">
              {stressTools.map((t) => (
                <button key={t.id} type="button" className="wb-stress__btn" title={t.description} onClick={() => applyStress(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="wb-diag">
            <div className="wb-diag__head">
              <p className="wb-label">Diagnostics</p>
              <div className="wb-diag__filters" role="group" aria-label="Filter diagnostics">
                <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                  All {result.diagnostics.length}
                </button>
                {(['error', 'warning', 'info'] as const).map((s) => (
                  <button key={s} type="button" className={`sev-${s}`} aria-pressed={filter === s} onClick={() => setFilter(filter === s ? 'all' : s)}>
                    {SEVERITY_LABEL[s]} {result.counts[s]}
                  </button>
                ))}
              </div>
            </div>
            {visible.length === 0 ? (
              <p className="wb-empty wb-empty--ok">
                {result.diagnostics.length === 0 ? '✓ No diagnostics. Every block is valid.' : 'Nothing at this severity.'}
              </p>
            ) : (
              <ul className="wb-diag__list">
                {visible.map((d, i) => (
                  <li key={`${d.code}${d.path}${i}`}>
                    <button
                      type="button"
                      className={`wb-diag__item${d.blockIndex !== undefined && d.blockIndex === selected ? ' is-selected' : ''}`}
                      onClick={() => onDiagnosticClick(d)}
                    >
                      <span className={`wb-sev wb-sev--${d.severity}`}>{d.severity}</span>
                      <span className="wb-diag__msg">{d.message}</span>
                      {d.hint && <span className="wb-diag__hint">{d.hint}</span>}
                      <code className="wb-diag__meta">
                        {d.code} · {d.line ? `line ${d.line}:${d.column}` : d.path || 'document'}
                      </code>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="wb-panel wb-panel--preview" aria-label="Preview">
          <div className="wb-preview-bar">
            <div className="wb-seg" role="group" aria-label="Render mode">
              <button type="button" aria-pressed={mode === 'editor'} onClick={() => setMode('editor')}>
                Editor view
              </button>
              <button type="button" aria-pressed={mode === 'published'} onClick={() => setMode('published')}>
                Published view
              </button>
            </div>
            <label className="wb-select">
              Phone
              <select value={mobileWidth} onChange={(e) => setMobileWidth(Number(e.target.value))}>
                {MOBILE_WIDTHS.map((w) => (
                  <option key={w} value={w}>
                    {w}px
                  </option>
                ))}
              </select>
            </label>
            <label className="wb-select">
              Desktop
              <select value={desktopWidth} onChange={(e) => setDesktopWidth(Number(e.target.value))}>
                {DESKTOP_WIDTHS.map((w) => (
                  <option key={w} value={w}>
                    {w}px
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="wb-devices">
            <DeviceFrame label="Phone" width={mobileWidth} fit={false} scrollRef={mobileScroll}>
              {preview}
            </DeviceFrame>
            <DeviceFrame label="Desktop" width={desktopWidth} fit scrollRef={desktopScroll}>
              {preview}
            </DeviceFrame>
          </div>

          <p className="wb-status-bar" aria-live="polite">
            <span>
              <strong>{rendered}</strong>/{result.blocks.length} blocks rendered
            </span>
            <span>
              <strong>{fallbacks}</strong> fallback{fallbacks === 1 ? '' : 's'}
            </span>
            <span className={result.ok ? 'is-ok' : 'is-err'}>{result.ok ? 'Publishable' : 'Has errors'}</span>
            {mounted && <span>validated in {timing < 1 ? timing.toFixed(2) : timing.toFixed(1)} ms</span>}
            {boot.shared && <span>loaded from a share link</span>}
          </p>
        </section>
      </div>

      {toast && (
        <div className="wb-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
