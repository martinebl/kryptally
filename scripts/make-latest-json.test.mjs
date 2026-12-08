import { describe, it, expect } from 'vitest';
import { buildManifest, platformForSignature, prettifyNotes } from './make-latest-json.mjs';

const BASE_URL = 'https://example.test/releases/download/v3.4.5';

const allSignatures = [
  { fileName: 'Kryptally_3.4.5_amd64.AppImage.sig', signature: 'sig-linux' },
  { fileName: 'Kryptally_3.4.5_x64-setup.exe.sig', signature: 'sig-windows' },
  { fileName: 'Kryptally_aarch64.app.tar.gz.sig', signature: 'sig-mac-arm' },
  { fileName: 'Kryptally_x86_64.app.tar.gz.sig', signature: 'sig-mac-intel' },
];

describe('platformForSignature', () => {
  it.each([
    ['Kryptally_3.4.5_amd64.AppImage.sig', 'linux-x86_64'],
    ['Kryptally_3.4.5_x64-setup.exe.sig', 'windows-x86_64'],
    ['Kryptally_aarch64.app.tar.gz.sig', 'darwin-aarch64'],
    ['Kryptally_x86_64.app.tar.gz.sig', 'darwin-x86_64'],
  ])('maps %s to %s', (fileName, platform) => {
    expect(platformForSignature(fileName)).toBe(platform);
  });

  it.each([
    'Kryptally_3.4.5_x64_en-US.msi.sig',
    'Kryptally_3.4.5_amd64.deb.sig',
    'Kryptally.app.tar.gz.sig',
  ])('ignores %s', (fileName) => {
    expect(platformForSignature(fileName)).toBeNull();
  });
});

describe('prettifyNotes', () => {
  it('replaces the emoji shortcodes used in generated release notes', () => {
    expect(prettifyNotes('- :sparkles: New thing\n- :bug: Fixed thing')).toBe('- ✨ New thing\n- 🐛 Fixed thing');
  });

  it('leaves unknown shortcodes alone', () => {
    expect(prettifyNotes(':unknown: text')).toBe(':unknown: text');
  });
});

describe('buildManifest', () => {
  const build = (signatures) =>
    buildManifest({
      tag: 'v3.4.5',
      notes: '- :bug: Fixed thing',
      pubDate: '2031-02-03T04:05:06.000Z',
      baseUrl: BASE_URL,
      signatures,
    });

  it('builds a manifest entry for every desktop platform', () => {
    expect(build(allSignatures)).toEqual({
      version: '3.4.5',
      notes: '- 🐛 Fixed thing',
      pub_date: '2031-02-03T04:05:06.000Z',
      platforms: {
        'linux-x86_64': { signature: 'sig-linux', url: `${BASE_URL}/Kryptally_3.4.5_amd64.AppImage` },
        'windows-x86_64': { signature: 'sig-windows', url: `${BASE_URL}/Kryptally_3.4.5_x64-setup.exe` },
        'darwin-aarch64': { signature: 'sig-mac-arm', url: `${BASE_URL}/Kryptally_aarch64.app.tar.gz` },
        'darwin-x86_64': { signature: 'sig-mac-intel', url: `${BASE_URL}/Kryptally_x86_64.app.tar.gz` },
      },
    });
  });

  it('trims whitespace around signatures', () => {
    const manifest = build(allSignatures.map((s) => ({ ...s, signature: `${s.signature}\n` })));
    expect(manifest.platforms['linux-x86_64'].signature).toBe('sig-linux');
  });

  it('ignores signatures for bundles that cannot self-update', () => {
    const manifest = build([...allSignatures, { fileName: 'Kryptally_3.4.5_x64_en-US.msi.sig', signature: 'sig-msi' }]);
    expect(manifest.platforms['windows-x86_64'].signature).toBe('sig-windows');
  });

  it('fails when a platform is missing, so a release never ships a partial manifest', () => {
    expect(() => build(allSignatures.slice(1))).toThrow(/linux-x86_64/);
  });

  it('fails on two signatures for the same platform', () => {
    expect(() => build([...allSignatures, { fileName: 'Other_amd64.AppImage.sig', signature: 'x' }])).toThrow(
      /linux-x86_64/,
    );
  });

  it('rejects tags that are not semver', () => {
    expect(() => buildManifest({ tag: 'nightly', notes: '', pubDate: '', baseUrl: BASE_URL, signatures: allSignatures })).toThrow(
      /semver/,
    );
  });
});
