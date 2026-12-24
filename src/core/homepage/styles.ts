import { ORDER } from './sections';

const STYLE_ID = 'rht-styles';

export function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;

  const orderRules = Object.entries(ORDER)
    .map(([role, n]) => `[data-rht-role="${role}"]{order:${n}}`)
    .join('\n');

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
[data-rht-root]{display:flex;flex-direction:column}
${orderRules}
[data-rht-hidden]{display:none !important}

.rht-toggle{
  display:flex;align-items:center;gap:8px;width:100%;
  margin:0 0 16px;padding:10px 12px;
  border:1px solid rgba(127,127,127,.35);border-radius:8px;
  background:transparent;color:inherit;font:inherit;font-weight:700;
  text-align:left;cursor:pointer;
}
.rht-toggle:hover{background:rgba(127,127,127,.12)}
.rht-caret{display:inline-block;transition:transform .15s}
.rht-toggle[aria-expanded="true"] .rht-caret{transform:rotate(90deg)}
`;
  document.head.appendChild(style);
}