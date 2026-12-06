import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TimePicker } from './TimePicker';

const noop = () => undefined;

describe('TimePicker (closed)', () => {
  it('shows the chosen time on a field labelled by the label and the value', () => {
    const html = renderToStaticMarkup(<TimePicker label="Lembrete" value="07:42" onChange={noop} hint="Quando revisar." />);
    expect(html).toContain('Lembrete');
    expect(html).toContain('07:42');
    expect(html).toContain('Quando revisar.');
    expect(html).toMatch(/aria-labelledby="[^"]+-label [^"]+"/);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
  });

  it('shows a quiet placeholder when no time is chosen', () => {
    const html = renderToStaticMarkup(<TimePicker label="Lembrete" value="" onChange={noop} />);
    expect(html).toContain('Escolher horário');
    expect(html).toContain('text-placeholder');
  });
});
