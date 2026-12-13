import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { cn } from "cn";
import { Text } from "./text";

export type TableColumn = { label: string; isNumber?: boolean };
// A null cell is left empty in the table and left out of the phone card.
export type TableRow = {
  key: string;
  cells: ReactNode[];
  href?: string;
  isQuiet?: boolean;
};

// The first cell of a row with an address is its link, so a row is opened the
// same way with a mouse, a finger or a keyboard.
export function DataTable({
  columns,
  rows,
  empty,
}: {
  columns: TableColumn[];
  rows: TableRow[];
  empty: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-panel p-6 ring-1 ring-border">
        <Text tone="muted">{empty}</Text>
      </div>
    );
  }
  const lead = (row: TableRow) =>
    row.href ? (
      <Link
        href={row.href}
        className="underline decoration-border underline-offset-4 hover:decoration-foreground"
      >
        {row.cells[0]}
      </Link>
    ) : (
      row.cells[0]
    );
  return (
    <>
      {/* On a phone each row is a card, so nothing hides off the side of the screen. */}
      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <li
            key={row.key}
            className={cn(
              "flex flex-col gap-2 rounded-panel p-4 ring-1 ring-border",
              row.isQuiet && "text-muted-foreground",
            )}
          >
            <span className="type-label font-semibold">{lead(row)}</span>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {row.cells.slice(1).map((cell, index) =>
                cell === null ? null : (
                  <Fragment key={index}>
                    <dt className="type-caption text-muted-foreground">
                      {columns[index + 1]?.label}
                    </dt>
                    <dd className="type-label break-words">{cell}</dd>
                  </Fragment>
                ),
              )}
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-panel ring-1 ring-border md:block">
        <table className="w-full min-w-max border-collapse">
          <thead>
            <tr className="bg-muted">
              {columns.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className={cn(
                    "px-4 py-2.5 type-caption whitespace-nowrap text-muted-foreground",
                    column.isNumber ? "text-right" : "text-left",
                  )}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.key}
                className={cn(
                  "border-t border-border align-top",
                  row.isQuiet && "text-muted-foreground",
                )}
              >
                {row.cells.map((cell, index) => (
                  <td
                    key={index}
                    className={cn(
                      "px-4 py-3 type-label",
                      columns[index]?.isNumber && "text-right tabular-nums",
                    )}
                  >
                    {index === 0 ? lead(row) : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
