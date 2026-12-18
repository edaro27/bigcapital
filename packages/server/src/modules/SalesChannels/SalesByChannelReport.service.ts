import { Inject, Injectable } from '@nestjs/common';
import * as moment from 'moment';
import { raw } from 'objection';
import { AcceptType } from '@/constants/accept-type';
import { DiscountType } from '@/common/types/Discount';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { TableSheet } from '@/modules/FinancialStatements/common/TableSheet';
import { ITableData } from '@/modules/FinancialStatements/types/Table.types';
import {
  SalesByChannelQueryDto,
  SalesByChannelReportResponseDto,
  SalesByChannelRowDto,
} from './dtos/SalesByChannelReport.dto';
import { SalesChannelsService } from './SalesChannels.service';

interface GroupedSalesChannelRow {
  salesChannelId: number | null;
  invoiceCount: number | string;
  subtotalSum: number | string;
  discountsSum: number | string;
  taxSum: number | string;
  totalSum: number | string;
  paidSum: number | string;
  dueSum: number | string;
}

const toAmount = (value: unknown) => Number(value ?? 0);
const normalizeAmount = (value: number) => Number(value.toFixed(8));

const DISCOUNT_SQL = `CASE WHEN discount_type = '${DiscountType.Amount}' THEN COALESCE(discount, 0) ELSE COALESCE(balance, 0) * (COALESCE(discount, 0) / 100) END`;
const TOTAL_SQL = `(COALESCE(balance, 0) + CASE WHEN COALESCE(is_inclusive_tax, 0) = 0 THEN COALESCE(tax_amount_withheld, 0) ELSE 0 END - (${DISCOUNT_SQL}) + COALESCE(adjustment, 0))`;
const DUE_SQL = `GREATEST((${TOTAL_SQL}) - (COALESCE(payment_amount, 0) + COALESCE(writtenoff_amount, 0) + COALESCE(credited_amount, 0)), 0)`;

@Injectable()
export class SalesByChannelReportService {
  constructor(
    private readonly salesChannels: SalesChannelsService,
    private readonly tenancyContext: TenancyContext,
    @Inject(SaleInvoice.name)
    private readonly saleInvoiceModel: TenantModelProxy<typeof SaleInvoice>,
  ) {}

  public async report(
    query: SalesByChannelQueryDto,
  ): Promise<SalesByChannelReportResponseDto> {
    const normalizedQuery = {
      fromDate: query.fromDate ?? moment().startOf('year').format('YYYY-MM-DD'),
      toDate: query.toDate ?? moment().format('YYYY-MM-DD'),
      includeDrafts: query.includeDrafts ?? false,
      salesChannelId: query.salesChannelId ?? null,
    };

    const [channels, groupedRows, tenantMetadata] = await Promise.all([
      this.salesChannels.list(true),
      this.saleInvoiceModel()
        .query()
        .select('sales_channel_id')
        .select(raw('COUNT(*) AS INVOICE_COUNT'))
        .select(raw('COALESCE(SUM(COALESCE(balance, 0)), 0) AS SUBTOTAL_SUM'))
        .select(raw(`COALESCE(SUM(${DISCOUNT_SQL}), 0) AS DISCOUNTS_SUM`))
        .select(
          raw('COALESCE(SUM(COALESCE(tax_amount_withheld, 0)), 0) AS TAX_SUM'),
        )
        .select(raw(`COALESCE(SUM(${TOTAL_SQL}), 0) AS TOTAL_SUM`))
        .select(
          raw('COALESCE(SUM(COALESCE(payment_amount, 0)), 0) AS PAID_SUM'),
        )
        .select(raw(`COALESCE(SUM(${DUE_SQL}), 0) AS DUE_SUM`))
        .modify(
          'filterDateRange',
          normalizedQuery.fromDate,
          normalizedQuery.toDate,
        )
        .onBuild((builder) => {
          if (!normalizedQuery.includeDrafts) builder.modify('published');
          if (normalizedQuery.salesChannelId) {
            builder.where('sales_channel_id', normalizedQuery.salesChannelId);
          }
        })
        .groupBy('sales_channel_id'),
      this.tenancyContext.getTenantMetadata(),
    ]);

    const rows = new Map<string, SalesByChannelRowDto>();
    channels.forEach((channel) => {
      if (
        normalizedQuery.salesChannelId &&
        channel.id !== normalizedQuery.salesChannelId
      ) {
        return;
      }
      rows.set(
        String(channel.id),
        this.emptyRow(channel.id, channel.name, !channel.active),
      );
    });

    (groupedRows as unknown as GroupedSalesChannelRow[]).forEach(
      (groupedRow) => {
        const channelId = groupedRow.salesChannelId ?? null;
        const key = channelId !== null ? String(channelId) : 'unspecified';
        const row =
          rows.get(key) ??
          this.emptyRow(
            channelId,
            channelId === null ? 'Unspecified' : `Sales channel #${channelId}`,
            false,
          );

        row.invoiceCount = toAmount(groupedRow.invoiceCount);
        row.subtotal = normalizeAmount(toAmount(groupedRow.subtotalSum));
        row.discounts = normalizeAmount(toAmount(groupedRow.discountsSum));
        row.tax = normalizeAmount(toAmount(groupedRow.taxSum));
        row.total = normalizeAmount(toAmount(groupedRow.totalSum));
        row.paid = normalizeAmount(toAmount(groupedRow.paidSum));
        row.due = normalizeAmount(toAmount(groupedRow.dueSum));
        rows.set(key, row);
      },
    );

    const data = [...rows.values()].sort((a, b) => {
      if (a.salesChannelId === null) return 1;
      if (b.salesChannelId === null) return -1;
      return a.name.localeCompare(b.name);
    });
    const total = data.reduce(
      (aggregate, row) => {
        aggregate.invoiceCount += row.invoiceCount;
        aggregate.subtotal = normalizeAmount(aggregate.subtotal + row.subtotal);
        aggregate.discounts = normalizeAmount(
          aggregate.discounts + row.discounts,
        );
        aggregate.tax = normalizeAmount(aggregate.tax + row.tax);
        aggregate.total = normalizeAmount(aggregate.total + row.total);
        aggregate.paid = normalizeAmount(aggregate.paid + row.paid);
        aggregate.due = normalizeAmount(aggregate.due + row.due);
        return aggregate;
      },
      this.emptyRow(null, 'Total', false),
    );

    return {
      data,
      total,
      query: normalizedQuery,
      meta: {
        baseCurrency: tenantMetadata.baseCurrency,
        sheetName: 'Sales by Channel',
      },
    };
  }

  public async export(
    query: SalesByChannelQueryDto,
    format:
      | typeof AcceptType.ApplicationCsv
      | typeof AcceptType.ApplicationXlsx,
  ): Promise<string | Buffer> {
    const report = await this.report(query);
    const tableSheet = new TableSheet(this.toTable(report));

    if (format === AcceptType.ApplicationCsv) return tableSheet.convertToCSV();
    return tableSheet.convertToBuffer(tableSheet.convertToXLSX(), 'xlsx');
  }

  private emptyRow(
    salesChannelId: number | null,
    name: string,
    archived: boolean,
  ): SalesByChannelRowDto {
    return {
      salesChannelId,
      name,
      archived,
      invoiceCount: 0,
      subtotal: 0,
      discounts: 0,
      tax: 0,
      total: 0,
      paid: 0,
      due: 0,
    };
  }

  private toTable(report: SalesByChannelReportResponseDto): ITableData {
    const columns = [
      { key: 'name', label: 'Sales channel' },
      { key: 'invoiceCount', label: 'Invoice count' },
      { key: 'subtotal', label: 'Subtotal' },
      { key: 'discounts', label: 'Discounts' },
      { key: 'tax', label: 'Tax' },
      { key: 'total', label: 'Total invoiced' },
      { key: 'paid', label: 'Amount paid' },
      { key: 'due', label: 'Amount due' },
    ];
    const data = [...report.data, report.total];

    return {
      columns,
      rows: data.map((row) => ({
        id: String(row.salesChannelId ?? row.name),
        rowTypes: row.name === 'Total' ? ['total'] : ['channel'],
        cells: columns.map((column) => ({
          key: column.key,
          value:
            column.key === 'name' || column.key === 'invoiceCount'
              ? String(row[column.key])
              : toAmount(row[column.key]).toFixed(2),
        })),
      })),
    };
  }
}
