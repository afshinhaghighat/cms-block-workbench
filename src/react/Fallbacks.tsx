import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { BlockResult, Diagnostic } from '../types.js';

const SEVERITY_LABEL = { error: 'Error', warning: 'Warning', info: 'Note' } as const;

/** A compact, accessible list of diagnostics. Used inside fallbacks and by editor UIs. */
export function DiagnosticList({ diagnostics, compact }: { diagnostics: Diagnostic[]; compact?: boolean }) {
  if (!diagnostics.length) return null;
  return (
    <ul className={`cbw-diagnostics${compact ? ' cbw-diagnostics--compact' : ''}`}>
      {diagnostics.map((d, i) => (
        <li key={`${d.code}-${d.path}-${i}`} className={`cbw-diagnostic cbw-diagnostic--${d.severity}`} data-code={d.code}>
          <span className="cbw-diagnostic__severity">{SEVERITY_LABEL[d.severity]}</span>
          <span className="cbw-diagnostic__message">{d.message}</span>
          {!compact && d.hint && <span className="cbw-diagnostic__hint">{d.hint}</span>}
          <code className="cbw-diagnostic__meta">
            {d.code}
            {d.path ? ` · ${d.path}` : ''}
          </code>
        </li>
      ))}
    </ul>
  );
}

function rawPreview(raw: unknown): string {
  try {
    const text = JSON.stringify(raw, null, 2) ?? String(raw);
    return text.length > 600 ? `${text.slice(0, 600)}\n…` : text;
  } catch {
    return String(raw);
  }
}

/** Shown in place of a block whose `type` is not registered (or missing). */
export function UnknownBlockFallback({ block }: { block: BlockResult }) {
  return (
    <div className="cbw-fallback cbw-fallback--unknown" role="group" aria-label={`Unknown block ${block.type ?? ''}`} data-block-status="unknown">
      <div className="cbw-fallback__head">
        <span className="cbw-fallback__badge">Unknown block</span>
        <code className="cbw-fallback__type">{block.type ? `type: "${block.type}"` : 'no type'}</code>
        <span className="cbw-fallback__pos">#{block.index + 1}</span>
      </div>
      <DiagnosticList diagnostics={block.diagnostics} />
      <details className="cbw-fallback__raw">
        <summary>Raw content</summary>
        <pre>{rawPreview(block.raw)}</pre>
      </details>
    </div>
  );
}

/** Shown in place of a known block whose content failed its schema. */
export function InvalidBlockFallback({ block }: { block: BlockResult }) {
  const label = block.definition?.label ?? block.type ?? 'Block';
  const errors = block.diagnostics.filter((d) => d.severity === 'error').length;
  return (
    <div className="cbw-fallback cbw-fallback--invalid" role="group" aria-label={`${label} block with errors`} data-block-status="invalid">
      <div className="cbw-fallback__head">
        <span className="cbw-fallback__badge">{label} needs fixes</span>
        <span className="cbw-fallback__count">
          {errors} error{errors === 1 ? '' : 's'}
        </span>
        <span className="cbw-fallback__pos">#{block.index + 1}</span>
      </div>
      <DiagnosticList diagnostics={block.diagnostics} />
    </div>
  );
}

interface BoundaryProps {
  block: BlockResult;
  mode: 'editor' | 'published';
  children: ReactNode;
}

/** Catches render-time exceptions in custom block components so one bug never blanks the page. */
export class BlockErrorBoundary extends Component<BoundaryProps, { error?: Error }> {
  override state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    if (typeof console !== 'undefined') console.error(`[cms-block-workbench] block #${this.props.block.index + 1} crashed`, error, info.componentStack);
  }

  override componentDidUpdate(prev: BoundaryProps) {
    if (prev.block.raw !== this.props.block.raw && this.state.error) this.setState({ error: undefined });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    if (this.props.mode === 'published') return null;
    return (
      <div className="cbw-fallback cbw-fallback--crashed" role="group" data-block-status="crashed">
        <div className="cbw-fallback__head">
          <span className="cbw-fallback__badge">Render error</span>
          <code className="cbw-fallback__type">type: "{this.props.block.type}"</code>
          <span className="cbw-fallback__pos">#{this.props.block.index + 1}</span>
        </div>
        <p className="cbw-fallback__message">The block component threw: {this.state.error.message}</p>
      </div>
    );
  }
}
