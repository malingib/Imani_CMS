import React, { TableHTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react';

export interface BaseTableProps extends TableHTMLAttributes<HTMLTableElement> {
  className?: string;
}

export function BaseTable({ className = '', ...props }: BaseTableProps) {
  return (
    <table
      className={`w-full caption-bottom text-sm ${className}`}
      {...props}
    />
  );
}

export interface BaseTableHeaderProps extends TableHTMLAttributes<HTMLTableSectionElement> {
  className?: string;
}

export function BaseTableHeader({ className = '', ...props }: BaseTableHeaderProps) {
  return (
    <thead
      className={`[&_tr]:border-b ${className}`}
      {...props}
    />
  );
}

export interface BaseTableBodyProps extends TableHTMLAttributes<HTMLTableSectionElement> {
  className?: string;
}

export function BaseTableBody({ className = '', ...props }: BaseTableBodyProps) {
  return (
    <tbody
      className={`[&_tr:last-child]:border-0 ${className}`}
      {...props}
    />
  );
}

export interface BaseTableRowProps extends TableHTMLAttributes<HTMLTableRowElement> {
  className?: string;
}

export function BaseTableRow({ className = '', ...props }: BaseTableRowProps) {
  return (
    <tr
      className={`border-b transition-colors hover:bg-gray-50/50 data-[state=selected]:bg-gray-100 ${className}`}
      {...props}
    />
  );
}

export interface BaseTableHeadProps extends ThHTMLAttributes<HTMLTableCellElement> {
  className?: string;
}

export function BaseTableHead({ className = '', ...props }: BaseTableHeadProps) {
  return (
    <th
      className={`h-12 px-4 text-left align-middle font-medium text-gray-500 [&:has([role=checkbox])]:pr-0 ${className}`}
      {...props}
    />
  );
}

export interface BaseTableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  className?: string;
}

export function BaseTableCell({ className = '', ...props }: BaseTableCellProps) {
  return (
    <td
      className={`p-4 align-middle [&:has([role=checkbox])]:pr-0 ${className}`}
      {...props}
    />
  );
}