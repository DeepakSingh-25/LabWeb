import { PagerComponent } from './pager.component';

describe('PagerComponent', () => {
  const pager = (total: number, page: number, size = 12) => Object.assign(new PagerComponent(), { total, page, size });

  it('should offer five pages around the current one', () => {
    expect(pager(200, 1).numbers).toEqual([1, 2, 3, 4, 5]);
    expect(pager(200, 9).numbers).toEqual([7, 8, 9, 10, 11]);
    expect(pager(200, 17).numbers).toEqual([13, 14, 15, 16, 17]);
    expect(pager(20, 2).numbers).toEqual([1, 2]);
  });

  it('should say which rows are on screen', () => {
    const last = pager(30, 3);
    expect([last.first, last.last, last.pages]).toEqual([25, 30, 3]);
  });
});
