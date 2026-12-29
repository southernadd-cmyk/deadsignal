import { describe, expect, it } from 'vitest';
import { joinSpoken } from '../../src/access/speech';

describe('spoken messages', () => {
  it('never doubles the full stop between a message and the next choice', () => {
    expect(joinSpoken(['Scanning paused. Press your switch to resume.', 'Resume scanning'])).toBe('Scanning paused. Press your switch to resume. Resume scanning');
  });
  it('still separates messages that do not end a sentence', () => {
    expect(joinSpoken(['Medbay selected', 'Back', 'Return to the ship'])).toBe('Medbay selected. Back. Return to the ship');
    expect(joinSpoken(['Ready?', '“All clear.”', '', ' Back '])).toBe('Ready? “All clear.” Back');
    expect(joinSpoken([])).toBe('');
  });
});
