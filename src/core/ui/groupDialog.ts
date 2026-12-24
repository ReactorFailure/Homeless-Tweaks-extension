import { currentTheme, injectCss } from '../dom';
import { isHexColor, PRESET_COLORS } from '../types';

export type GroupDialogResult =
  | { action: 'save'; name: string; color: string }
  | { action: 'delete' }
  | null;

export interface GroupDialogOptions {
  title: string;
  name?: string;
  color?: string;
  canDelete?: boolean;
}

const CSS = `
.rht-dialog{--rht-bg:#fff;--rht-fg:#1f2937;--rht-line:#cbd5e1;--rht-input:#fff;
  width:min(360px,92vw);padding:0;border:1px solid var(--rht-line);border-radius:12px;
  background:var(--rht-bg);color:var(--rht-fg);box-shadow:0 10px 40px rgba(0,0,0,.4)}
.rht-dialog[data-rht-theme="dark"]{--rht-bg:#232527;--rht-fg:#f3f4f6;--rht-line:#4b5563;
  --rht-input:#18191b;color-scheme:dark}
.rht-dialog::backdrop{background:rgba(0,0,0,.55)}
.rht-dialog form{display:flex;flex-direction:column;gap:16px;padding:20px}
.rht-dialog h3{margin:0;font-size:18px;font-weight:700;color:var(--rht-fg)}
.rht-field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600;color:var(--rht-fg)}
.rht-field input[type=text]{padding:8px 10px;border:1px solid var(--rht-line);border-radius:8px;
  background:var(--rht-input);color:var(--rht-fg);font:inherit;font-weight:400}
.rht-swatches{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.rht-swatch{width:28px;height:28px;padding:0;border:2px solid transparent;border-radius:50%;
  box-shadow:0 0 0 1px rgba(127,127,127,.4);cursor:pointer}
.rht-swatch[aria-pressed="true"]{border-color:var(--rht-fg)}
.rht-swatches input[type=color]{width:34px;height:28px;padding:0;border:0;background:none;cursor:pointer}
.rht-preview{padding:10px 12px;border:1px solid rgba(0,0,0,.08);border-radius:8px;
  font-size:14px;font-weight:700;color:#1f2937}
.rht-actions{display:flex;gap:8px;justify-content:flex-end}
.rht-spacer{margin-right:auto}
.rht-btn{padding:8px 14px;border:1px solid var(--rht-line);border-radius:8px;background:var(--rht-bg);
  color:var(--rht-fg);font:inherit;font-weight:600;cursor:pointer}
.rht-btn-primary{border-color:#2563eb;background:#2563eb;color:#fff}
.rht-btn-danger{border-color:#ef4444;color:#ef4444}
`;

function button(text: string, cls: string, type: 'button' | 'submit' = 'button') {
  const b = document.createElement('button');
  b.type = type;
  b.className = `rht-btn ${cls}`.trim();
  b.textContent = text;
  return b;
}

function field(tag: 'label' | 'div', text: string, child: HTMLElement): HTMLElement {
  const wrap = document.createElement(tag);
  wrap.className = 'rht-field';
  const span = document.createElement('span');
  span.textContent = text;
  wrap.append(span, child);
  return wrap;
}

export function openGroupDialog(opts: GroupDialogOptions): Promise<GroupDialogResult> {
  injectCss('rht-dialog-styles', CSS);

  return new Promise((resolve) => {
    const initial =
      opts.color && isHexColor(opts.color) ? opts.color : (PRESET_COLORS[0] ?? '#fde68a');
    let color = initial.toLowerCase();

    const dlg = document.createElement('dialog');
    dlg.className = 'rht-dialog';
    dlg.dataset.rhtOwn = '';
    dlg.dataset.rhtTheme = currentTheme();
    const form = document.createElement('form');

    const heading = document.createElement('h3');
    heading.textContent = opts.title;

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 40;
    nameInput.required = true;
    nameInput.placeholder = 'e.g. Obbies';
    nameInput.value = opts.name ?? '';

    // Colour: presets + custom picker
    const swatches = document.createElement('div');
    swatches.className = 'rht-swatches';
    const swatchBtns: HTMLButtonElement[] = [];
    for (const c of PRESET_COLORS) {
      const s = document.createElement('button');
      s.type = 'button';
      s.className = 'rht-swatch';
      s.style.background = c;
      s.dataset.color = c;
      s.title = c;
      s.setAttribute('aria-label', `Colour ${c}`);
      s.addEventListener('click', () => setColor(c));
      swatchBtns.push(s);
      swatches.append(s);
    }
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.title = 'Custom colour';
    picker.addEventListener('input', () => setColor(picker.value));
    swatches.append(picker);

    const preview = document.createElement('div');
    preview.className = 'rht-preview';

    const setColor = (c: string) => {
      color = c.toLowerCase();
      picker.value = color;
      preview.style.background = color;
      for (const s of swatchBtns) s.setAttribute('aria-pressed', String(s.dataset.color === color));
    };
    const updatePreview = () => {
      preview.textContent = nameInput.value.trim() || 'Group name';
    };
    nameInput.addEventListener('input', updatePreview);
    setColor(color);
    updatePreview();

    // Buttons
    let done = false;
    const finish = (r: GroupDialogResult) => {
      if (done) return;
      done = true;
      dlg.close();
      dlg.remove();
      resolve(r);
    };

    const actions = document.createElement('div');
    actions.className = 'rht-actions';
    if (opts.canDelete) {
      const del = button('Delete', 'rht-btn-danger rht-spacer');
      del.addEventListener('click', () => {
        if (confirm(`Delete group "${opts.name ?? 'this group'}"? Its games move to Ungrouped.`)) {
          finish({ action: 'delete' });
        }
      });
      actions.append(del);
    }
    const cancel = button('Cancel', '');
    cancel.addEventListener('click', () => finish(null));
    actions.append(cancel, button('Save', 'rht-btn-primary', 'submit'));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.focus();
        return;
      }
      finish({ action: 'save', name, color });
    });
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault(); // Escape
      finish(null);
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) finish(null); // click on backdrop
    });

    form.append(
      heading,
      field('label', 'Name', nameInput),
      field('div', 'Colour', swatches),
      preview,
      actions,
    );
    dlg.append(form);
    document.body.append(dlg);
    dlg.showModal();
    nameInput.focus();
    nameInput.select();
  });
}