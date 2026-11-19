import { formatSeoulTime } from './format-seoul-time';

describe('formatSeoulTime', () => {
  it('shows the time in Korea Standard Time (UTC+9)', () => {
    expect(formatSeoulTime(new Date('2026-01-01T00:30:00Z'))).toBe('09:30');
  });
});
