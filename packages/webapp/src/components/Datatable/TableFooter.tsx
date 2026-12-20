import classNames from 'classnames';
import React, { useContext } from 'react';
import { ScrollSyncPane } from 'react-scroll-sync';
import TableContext from './TableContext';

export default function TableFooter() {
  const {
    props: { footer, loading },
    table: { footerGroups, rows },
  } = useContext(TableContext);

  if (!footer || loading || !rows?.length) {
    return null;
  }

  return (
    <ScrollSyncPane>
      <div className="tfooter">
        <div className="tfooter-inner">
          {footerGroups.map((group) => (
            <div {...group.getFooterGroupProps({ className: 'tr' })}>
              {group.headers.map((column) => (
                <div
                  {...column.getFooterProps({
                    className: classNames(column.className || '', 'td', {
                      'align-right': column.align === 'right',
                      'align-center': column.align === 'center',
                      [`td-${column.id}`]: column.id,
                    }),
                  })}
                >
                  <div className={'cell-inner'}>{column.render('Footer')}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </ScrollSyncPane>
  );
}
