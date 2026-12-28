import { code128 } from './code128';

/** The widths of the bars and spaces between them, read back from the path. */
const bars = (text: string): string => {
  const parts = [...code128(text).path.matchAll(/M(\d+) 0h(\d+)/g)].map(match => [+match[1], +match[2]]);
  return parts.map(([x, width], index) => {
    const next = parts[index + 1];
    return `${width}${next ? next[0] - x - width : ''}`;
  }).join('');
};

describe('code128', () => {
  it('should start with set B, end with the stop bars and carry the right check symbol', () => {
    // Start B, P J J 1 2 3 C, then 879 modulo 103: symbol 55, stop
    expect(bars('PJJ123C')).toBe('211214' + '313121' + '112133' + '112133' + '123221' + '223211' + '221132' + '131321' + '311321' + '2331112');
  });

  it('should leave white on both sides for the scanner', () => {
    const { path, width } = code128('A');
    expect(path.startsWith('M10 0')).toBeTrue();
    // Start, letter and check are 11 wide each, stop is 13
    expect(width).toBe(10 + 3 * 11 + 13 + 10);
  });

  it('should refuse what set B cannot hold', () => {
    expect(() => code128('नमूना')).toThrowError();
    expect(() => code128('')).toThrowError();
  });
});
