import { describe, it, expect } from 'vitest';
import { isLikelyPythonDict, pythonDictToJson } from './pythonDictToJson';

describe('pythonDictToJson utility', () => {
  describe('isLikelyPythonDict', () => {
    it('returns false for empty or non-dict strings', () => {
      expect(isLikelyPythonDict('')).toBe(false);
      expect(isLikelyPythonDict('   ')).toBe(false);
      expect(isLikelyPythonDict('plain text')).toBe(false);
      expect(isLikelyPythonDict('{"standard": "json"}')).toBe(false);
    });

    it('detects single-quoted keys', () => {
      expect(isLikelyPythonDict("{'key': 'value'}")).toBe(true);
      expect(isLikelyPythonDict("  {'id': 123}  ")).toBe(true);
    });

    it('detects Python boolean and null tokens', () => {
      expect(isLikelyPythonDict('{"active": True}')).toBe(true);
      expect(isLikelyPythonDict('{"deleted": False}')).toBe(true);
      expect(isLikelyPythonDict('{"data": None}')).toBe(true);
    });
  });

  describe('pythonDictToJson conversion', () => {
    it('converts single quotes to double quotes and Python tokens to JSON tokens', () => {
      const input = "{'name': 'ToolForge', 'active': True, 'archived': False, 'extra': None}";
      const output = pythonDictToJson(input);

      expect(JSON.parse(output)).toEqual({
        name: 'ToolForge',
        active: true,
        archived: false,
        extra: null,
      });
    });

    it('preserves contractions and mid-word apostrophes', () => {
      const input = "{'message': 'Don\\'t worry, it\\'s fine', 'title': \"Doctor's order\"}";
      const output = pythonDictToJson(input);

      const parsed = JSON.parse(output);
      expect(parsed.title).toBe("Doctor's order");
      expect(parsed.message).toBe("Don't worry, it's fine");
    });

    it('converts tuples to JSON arrays', () => {
      const input = "{'coords': (10, 20, 30)}";
      const output = pythonDictToJson(input);

      expect(JSON.parse(output)).toEqual({
        coords: [10, 20, 30],
      });
    });

    it('strips trailing commas before closing braces', () => {
      const input = "{'items': [1, 2, 3,],}";
      const output = pythonDictToJson(input);

      expect(JSON.parse(output)).toEqual({
        items: [1, 2, 3],
      });
    });
  });
});
