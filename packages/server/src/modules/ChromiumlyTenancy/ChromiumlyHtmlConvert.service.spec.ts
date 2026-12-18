import { promises as fs } from 'fs';
import { Chromiumly } from '@/libs/chromiumly/Chromiumly';
import { UrlConverter } from '@/libs/chromiumly/UrlConvert';
import { ChromiumlyHtmlConvert } from './ChromiumlyHtmlConvert.service';

describe('ChromiumlyHtmlConvert', () => {
  const originalDocsUrl = process.env.GOTENBERG_DOCS_URL;

  beforeEach(() => {
    global.__public_dirname = '/tmp/bigcapital-test-public';
    process.env.GOTENBERG_DOCS_URL = 'http://server:3000/public/';
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalDocsUrl === undefined) {
      delete process.env.GOTENBERG_DOCS_URL;
    } else {
      process.env.GOTENBERG_DOCS_URL = originalDocsUrl;
    }
  });

  it('writes temp HTML files with UUID filenames and cleans up even on conversion failure', async () => {
    const insert = jest.fn().mockResolvedValue(undefined);
    const del = jest.fn().mockResolvedValue(1);
    const where = jest.fn().mockReturnValue({ delete: del });
    const documentModel = (() => ({
      query: () => ({ insert, where }),
    })) as any;

    const writeSpy = jest
      .spyOn(fs, 'writeFile')
      .mockResolvedValue(undefined as any);
    const unlinkSpy = jest
      .spyOn(fs, 'unlink')
      .mockRejectedValue(new Error('ENOENT'));
    jest
      .spyOn(UrlConverter.prototype, 'convert')
      .mockRejectedValue(new Error('Gotenberg failed'));
    const urlSpy = jest.spyOn(Chromiumly, 'getDocumentUrl');

    const service = new ChromiumlyHtmlConvert(documentModel);

    await expect(service.convert('<html></html>')).rejects.toThrow(
      'Gotenberg failed',
    );

    const insertedFilename = insert.mock.calls[0][0].key;
    expect(insertedFilename).toMatch(
      /^document-print-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.html$/,
    );
    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(urlSpy).toHaveBeenCalledWith(`/pdf/${insertedFilename}`);
    expect(unlinkSpy).toHaveBeenCalledTimes(1);
    expect(where).toHaveBeenCalledWith('key', insertedFilename);
    expect(del).toHaveBeenCalledTimes(1);
  });
});
