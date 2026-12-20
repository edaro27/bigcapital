import { ImportModel } from './Import';

describe('ImportModel JSON field getters', () => {
  const createModel = (
    fields: Partial<Record<'columns' | 'params' | 'mapping', unknown>>,
  ): ImportModel => {
    const model = new ImportModel();
    Object.assign(model, fields);
    return model;
  };

  describe('columnsParsed', () => {
    it('parses a JSON string', () => {
      const model = createModel({
        columns: JSON.stringify(['Date', 'Description', 'Amount']),
      });

      expect(model.columnsParsed).toEqual(['Date', 'Description', 'Amount']);
    });

    it('returns an already-parsed array returned by mysql2', () => {
      const model = createModel({
        columns: ['Date', 'Description', 'Amount'],
      });

      expect(model.columnsParsed).toEqual(['Date', 'Description', 'Amount']);
    });

    it('falls back to [] for malformed JSON, empty string, null, or undefined', () => {
      expect(createModel({ columns: '{bad json' }).columnsParsed).toEqual([]);
      expect(createModel({ columns: '' }).columnsParsed).toEqual([]);
      expect(createModel({ columns: null }).columnsParsed).toEqual([]);
      expect(createModel({ columns: undefined }).columnsParsed).toEqual([]);
    });
  });

  describe('paramsParsed', () => {
    it('parses a JSON string', () => {
      const model = createModel({
        params: JSON.stringify({ accountId: 42, batch: 'abc123' }),
      });

      expect(model.paramsParsed).toEqual({ accountId: 42, batch: 'abc123' });
    });

    it('returns an already-parsed object returned by mysql2', () => {
      const model = createModel({
        params: { accountId: 42, batch: 'abc123' },
      });

      expect(model.paramsParsed).toEqual({ accountId: 42, batch: 'abc123' });
    });

    it('falls back to {} for malformed JSON, empty string, null, or undefined', () => {
      expect(createModel({ params: '{bad json' }).paramsParsed).toEqual({});
      expect(createModel({ params: '' }).paramsParsed).toEqual({});
      expect(createModel({ params: null }).paramsParsed).toEqual({});
      expect(createModel({ params: undefined }).paramsParsed).toEqual({});
    });
  });

  describe('mappingParsed', () => {
    const sampleMapping = [
      { from: 'Date', to: 'date', group: '' },
      { from: 'Description', to: 'description', group: '' },
      { from: 'Amount', to: 'amount', group: '' },
    ];

    it('parses a JSON string', () => {
      const model = createModel({
        mapping: JSON.stringify(sampleMapping),
      });

      expect(model.mappingParsed).toEqual(sampleMapping);
    });

    it('returns an already-parsed array returned by mysql2', () => {
      const model = createModel({
        mapping: sampleMapping,
      });

      expect(model.mappingParsed).toEqual(sampleMapping);
    });

    it('falls back to [] for malformed JSON, empty string, null, or undefined', () => {
      expect(createModel({ mapping: '{bad json' }).mappingParsed).toEqual([]);
      expect(createModel({ mapping: '' }).mappingParsed).toEqual([]);
      expect(createModel({ mapping: null }).mappingParsed).toEqual([]);
      expect(createModel({ mapping: undefined }).mappingParsed).toEqual([]);
    });
  });
});
