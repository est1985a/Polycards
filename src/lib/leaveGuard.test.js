import { describe, it, expect, vi } from 'vitest';
import { setLeaveGuard, mayLeave } from './leaveGuard';

describe('unsaved changes', () => {
  it('asks only while a screen has something to lose', () => {
    const confirm = vi.fn(() => false);
    expect(mayLeave(confirm)).toBe(true);
    let text = null;
    const stop = setLeaveGuard(() => text);
    expect(mayLeave(confirm)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    text = 'Leave?';
    expect(mayLeave(confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Leave?');
    expect(mayLeave(() => true)).toBe(true);
    stop();
    expect(mayLeave(confirm)).toBe(true);
  });

  it('an old screen closing late does not remove the new screen\'s question', () => {
    const stopOld = setLeaveGuard(() => 'old');
    const stopNew = setLeaveGuard(() => 'new');
    stopOld();
    expect(mayLeave(() => false)).toBe(false);
    stopNew();
  });
});
