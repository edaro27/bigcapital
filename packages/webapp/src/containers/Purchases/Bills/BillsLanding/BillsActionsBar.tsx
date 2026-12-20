import {
  Button,
  Classes,
  NavbarDivider,
  NavbarGroup,
  Intent,
  Alignment,
  Tag,
} from '@blueprintjs/core';
import { isEmpty } from 'lodash';
import React, { useMemo } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { summarizeBillsAmounts } from './billsAmountSummary';
import { useBillsListContext } from './BillsListProvider';
import { useBulkDeleteBillsDialog } from './hooks/use-bulk-delete-bills-dialog';
import { withBills } from './withBills';
import { withBillsActions } from './withBillsActions';
import type { WithBillsProps } from './withBills';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import {
  If,
  Can,
  Icon,
  FormattedMessage as T,
  DashboardActionViewsList,
  DashboardFilterButton,
  AdvancedFilterPopover,
  DashboardActionsBar,
} from '@/components';
import { MoneyDisplay } from '@/components/Money/MoneyDisplay';
import { BillAction, AbilitySubject } from '@/constants/abilityOption';
import { DialogsName } from '@/constants/dialogs';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { useCurrentOrganizationBaseCurrency } from '@/hooks/query';
import { useRefreshBills } from '@/hooks/query/bills';
import { useDownloadExportPdf } from '@/hooks/query/FinancialReports/use-export-pdf';
import { compose, formattedAmount } from '@/utils';

interface WithBillsActionsProps {
  setBillsTableState: (state: Record<string, any>) => void;
  resetBillsSelectedRows: () => void;
}

interface BillActionsBarProps
  extends Pick<WithBillsProps, 'billsSelectedRows'>,
    WithBillsActionsProps,
    WithDialogActionsProps {
  billsConditionsRoles: any[];
}

function BillActionsBar({
  setBillsTableState,
  resetBillsSelectedRows,
  billsConditionsRoles,
  billsSelectedRows,
  openDialog,
}: BillActionsBarProps) {
  const history = useHistory();
  const { refresh } = useRefreshBills();

  const { bills, billsViews, fields } = useBillsListContext();
  const baseCurrency = useCurrentOrganizationBaseCurrency();

  const { downloadAsync: downloadExportPdf } = useDownloadExportPdf();

  const selectedSummary = useMemo(() => {
    const selectedIds = new Set(billsSelectedRows || []);
    const selectedBills = (bills || []).filter((bill) =>
      selectedIds.has(bill.id),
    );
    return summarizeBillsAmounts(selectedBills, baseCurrency ?? '');
  }, [bills, billsSelectedRows, baseCurrency]);

  const handleClickNewBill = () => {
    history.push('/bills/new');
  };
  const handleTabChange = (view: { slug?: string } | null) => {
    setBillsTableState({
      viewSlug: view ? view.slug : null,
    });
  };
  const handleRefreshBtnClick = () => {
    refresh();
  };
  const handleImportBtnClick = () => {
    history.push('/bills/import');
  };
  const handleExportBtnClick = () => {
    openDialog(DialogsName.Export, { resource: 'bill' });
  };
  const handlePrintBtnClick = () => {
    downloadExportPdf({ resource: 'Bill' });
  };
  const { openBulkDeleteDialog, isValidatingBulkDeleteBills } =
    useBulkDeleteBillsDialog();

  const handleBulkDelete = () => {
    openBulkDeleteDialog(billsSelectedRows as number[]);
  };

  if (!isEmpty(billsSelectedRows)) {
    return (
      <DashboardActionsBar>
        <NavbarGroup>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="trash-16" iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
            onClick={handleBulkDelete}
            disabled={isValidatingBulkDeleteBills}
          />
          <NavbarDivider />
          <div className="bills-selection-summary">
            <Tag minimal round intent={Intent.PRIMARY}>
              {intl.get('bills.selected_count', {
                count: selectedSummary.count || billsSelectedRows.length,
              })}
            </Tag>
            <span className="bills-selection-summary__label">
              <T id={'bills.selected_total'} />:
            </span>
            <span className="bills-selection-summary__amount">
              <MoneyDisplay>
                {formattedAmount(
                  selectedSummary.amount,
                  selectedSummary.currencyCode,
                )}
              </MoneyDisplay>
            </span>
          </div>
        </NavbarGroup>
        <NavbarGroup align={Alignment.RIGHT}>
          <Button
            className={Classes.MINIMAL}
            text={<T id={'clear'} />}
            onClick={resetBillsSelectedRows}
          />
        </NavbarGroup>
      </DashboardActionsBar>
    );
  }

  return (
    <DashboardActionsBar>
      <NavbarGroup>
        <DashboardActionViewsList
          resourceName={'bills'}
          views={billsViews}
          allMenuItem={true}
          allMenuItemText={<T id={'all'} />}
          onChange={handleTabChange}
        />
        <NavbarDivider />
        <Can I={BillAction.Create} a={AbilitySubject.Bill}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'plus'} />}
            text={<T id={'new_bill'} />}
            onClick={handleClickNewBill}
          />
        </Can>
        <AdvancedFilterPopover
          advancedFilterProps={{
            conditions: billsConditionsRoles,
            defaultFieldKey: 'bill_number',
            fields: fields,
            onFilterChange: (filterConditions: any) => {
              setBillsTableState({ filterRoles: filterConditions });
            },
          }}
        >
          <DashboardFilterButton
            conditionsCount={billsConditionsRoles.length}
          />
        </AdvancedFilterPopover>

        <If condition={false}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'trash-16'} iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
          />
        </If>
        <NavbarDivider />
        <Button
          className={Classes.MINIMAL}
          icon={<Icon icon={'print-16'} iconSize={16} />}
          text={<T id={'print'} />}
          onClick={handlePrintBtnClick}
        />
        <Button
          className={Classes.MINIMAL}
          icon={<Icon icon={'file-import-16'} />}
          text={<T id={'import'} />}
          onClick={handleImportBtnClick}
        />
        <Button
          className={Classes.MINIMAL}
          icon={<Icon icon={'file-export-16'} iconSize={16} />}
          text={<T id={'export'} />}
          onClick={handleExportBtnClick}
        />
      </NavbarGroup>
      <NavbarGroup align={Alignment.RIGHT}>
        <Button
          className={Classes.MINIMAL}
          icon={<Icon icon="refresh-16" iconSize={14} />}
          onClick={handleRefreshBtnClick}
        />
      </NavbarGroup>
    </DashboardActionsBar>
  );
}

export const BillsActionsBar = compose(
  withBillsActions,
  withBills(({ billsTableState, billsSelectedRows }) => ({
    billsConditionsRoles: billsTableState.filterRoles,
    billsSelectedRows,
  })),
  withDialogActions,
)(BillActionsBar);
