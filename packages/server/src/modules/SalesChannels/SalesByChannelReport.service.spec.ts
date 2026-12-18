import { AcceptType } from '@/constants/accept-type';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { SalesByChannelReportService } from './SalesByChannelReport.service';
import { SalesChannelsService } from './SalesChannels.service';

interface MockQueryBuilder {
  select: jest.Mock;
  modify: jest.Mock;
  onBuild: jest.Mock;
  where: jest.Mock;
  groupBy: jest.Mock;
  then: (
    onFulfilled?: (rows: any[]) => unknown,
    onRejected?: (err: unknown) => unknown,
  ) => Promise<unknown>;
}

function createQueryBuilder(rows: any[]): MockQueryBuilder {
  const builder: MockQueryBuilder = {
    select: jest.fn(),
    modify: jest.fn(),
    onBuild: jest.fn(),
    where: jest.fn(),
    groupBy: jest.fn(),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(rows).then(onFulfilled, onRejected),
  };

  builder.select.mockReturnValue(builder);
  builder.modify.mockReturnValue(builder);
  builder.where.mockReturnValue(builder);
  builder.groupBy.mockReturnValue(builder);
  builder.onBuild.mockImplementation((callback: (qb: any) => void) => {
    callback(builder);
    return builder;
  });

  return builder;
}

describe('SalesByChannelReportService', () => {
  const listChannels = jest.fn();
  const getTenantMetadata = jest.fn();
  const queryFactory = jest.fn();

  const salesChannels = {
    list: listChannels,
  } as unknown as SalesChannelsService;
  const tenancyContext = {
    getTenantMetadata,
  } as unknown as TenancyContext;
  const saleInvoiceModel = (() => ({
    query: queryFactory,
  })) as unknown as TenantModelProxy<typeof SaleInvoice>;

  const service = new SalesByChannelReportService(
    salesChannels,
    tenancyContext,
    saleInvoiceModel,
  );

  beforeEach(() => {
    listChannels.mockReset();
    getTenantMetadata.mockReset();
    queryFactory.mockReset();
    getTenantMetadata.mockResolvedValue({ baseCurrency: 'USD' });
  });

  it('aggregates via SQL groupBy, filters published invoices by default, and merges channels', async () => {
    const builder = createQueryBuilder([
      {
        salesChannelId: 2,
        invoiceCount: '3',
        subtotalSum: '0.1',
        discountsSum: '0',
        taxSum: '0',
        totalSum: '0.1',
        paidSum: '0.1',
        dueSum: '0',
      },
      {
        salesChannelId: null,
        invoiceCount: 1,
        subtotalSum: '0.2',
        discountsSum: '0.05',
        taxSum: '0.02',
        totalSum: '0.17',
        paidSum: '0',
        dueSum: '0.17',
      },
    ]);
    queryFactory.mockReturnValue(builder);
    listChannels.mockResolvedValue([
      { id: 1, name: 'Phone', active: true },
      { id: 2, name: 'E-commerce', active: false },
    ]);

    const result = await service.report({
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
    });

    expect(builder.groupBy).toHaveBeenCalledWith('sales_channel_id');
    expect(builder.modify).toHaveBeenCalledWith(
      'filterDateRange',
      '2026-01-01',
      '2026-12-31',
    );
    expect(builder.modify).toHaveBeenCalledWith('published');
    expect(builder.where).not.toHaveBeenCalled();

    expect(result.data).toEqual([
      {
        salesChannelId: 2,
        name: 'E-commerce',
        archived: true,
        invoiceCount: 3,
        subtotal: 0.1,
        discounts: 0,
        tax: 0,
        total: 0.1,
        paid: 0.1,
        due: 0,
      },
      {
        salesChannelId: 1,
        name: 'Phone',
        archived: false,
        invoiceCount: 0,
        subtotal: 0,
        discounts: 0,
        tax: 0,
        total: 0,
        paid: 0,
        due: 0,
      },
      {
        salesChannelId: null,
        name: 'Unspecified',
        archived: false,
        invoiceCount: 1,
        subtotal: 0.2,
        discounts: 0.05,
        tax: 0.02,
        total: 0.17,
        paid: 0,
        due: 0.17,
      },
    ]);

    expect(result.total).toEqual({
      salesChannelId: null,
      name: 'Total',
      archived: false,
      invoiceCount: 4,
      subtotal: 0.3,
      discounts: 0.05,
      tax: 0.02,
      total: 0.27,
      paid: 0.1,
      due: 0.17,
    });
    expect(result.meta).toEqual({
      baseCurrency: 'USD',
      sheetName: 'Sales by Channel',
    });
  });

  it('includes drafts and filters by salesChannelId when requested', async () => {
    const builder = createQueryBuilder([]);
    queryFactory.mockReturnValue(builder);
    listChannels.mockResolvedValue([
      { id: 1, name: 'Phone', active: true },
      { id: 2, name: 'Email', active: true },
    ]);

    const result = await service.report({
      fromDate: '2026-01-01',
      toDate: '2026-06-30',
      includeDrafts: true,
      salesChannelId: 2,
    });

    expect(builder.modify).not.toHaveBeenCalledWith('published');
    expect(builder.where).toHaveBeenCalledWith('sales_channel_id', 2);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe('Email');
  });

  it('exports CSV and XLSX formats', async () => {
    const builder = createQueryBuilder([
      {
        salesChannelId: 1,
        invoiceCount: 2,
        subtotalSum: 150,
        discountsSum: 10,
        taxSum: 14,
        totalSum: 154,
        paidSum: 100,
        dueSum: 54,
      },
    ]);
    queryFactory.mockReturnValue(builder);
    listChannels.mockResolvedValue([{ id: 1, name: 'Phone', active: true }]);

    const csv = await service.export(
      { fromDate: '2026-01-01', toDate: '2026-12-31' },
      AcceptType.ApplicationCsv,
    );
    expect(typeof csv).toBe('string');
    expect(csv).toContain('Sales channel');
    expect(csv).toContain('Phone');
    expect(csv).toContain('154.00');

    const xlsx = await service.export(
      { fromDate: '2026-01-01', toDate: '2026-12-31' },
      AcceptType.ApplicationXlsx,
    );
    expect(Buffer.isBuffer(xlsx)).toBe(true);
    expect((xlsx as Buffer).length).toBeGreaterThan(0);
  });
});
