/*
 * The portal was ported from the 3 Month Internship Placement Program: its former name is not shown anywhere. No screen,
 * error, title, download name or README text says it, in English or Marathi. Comments, and names with an underscore
 * (IPP_…), may still mention it.
 */
const raw = import.meta.glob(['../src/**/*.{ts,tsx}', '../index.html', '../README.md'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const withoutComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('Wording', () => {
  it('reads the source files, the page and the README', () => {
    expect(Object.keys(raw)).toEqual(expect.arrayContaining(['../index.html', '../README.md', '../src/App.tsx', '../src/pages/LoginPage.tsx']));
  });

  it.each(Object.entries(raw))('%s does not show the former name', (file, source) => {
    const text = file.endsWith('.md') ? source : withoutComments(source);
    expect(text).not.toMatch(/\bIPP(?!_)\b/);
    expect(text).not.toMatch(/3 Month Internship|Internship Placement|INTERNSHIP|ipp\.sumago/);
    expect(text).not.toMatch(/इंटर्नशिप/);
  });
});
