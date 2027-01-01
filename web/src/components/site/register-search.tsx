"use client";

import { useId, useRef, useState } from "react";
import { type RegisterRow, filterRegister, padNumber, showBlank } from "@/lib/register";
import styles from "./register-search.module.css";

/**
 * The project register with its search box (R-8, AC-4, AC-5).
 *
 * Decisions: the server hands over every row as props and this component renders the table, so
 * all 144 rows are in the server HTML and a visitor without JavaScript still sees every entry
 * with all four columns; the browser only narrows the list, on all four fields, as you type
 * (`filterRegister`). The input is `type="text"` because the base stylesheet does not style
 * `type="search"`. Enter does not submit anything. The table has explicit ARIA roles because the
 * phone layout changes `display`, which can strip table semantics. The count line is a polite
 * live region, so a screen reader hears "no results" without moving focus. One of the three
 * client components allowed (invariant 11).
 */
export function RegisterSearch({ rows }: { rows: RegisterRow[] }) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const shown = filterRegister(rows, query);
  const searching = query.trim() !== "";

  return (
    <div>
      <form role="search" className={styles.search} onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={id}>Search the register</label>
        <div className={styles.searchRow}>
          <input
            ref={input}
            id={id}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Number, name, owner or contractor"
            autoComplete="off"
            enterKeyHint="search"
          />
          {searching ? (
            <button
              type="button"
              className="aj-button aj-outline"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </form>

      <p className={styles.status} role="status" aria-live="polite">
        {!searching
          ? `${rows.length} entries`
          : shown.length === 0
            ? "No entries match your search."
            : `Showing ${shown.length} of ${rows.length} entries`}
      </p>

      <table className={styles.table} role="table" aria-label="Project register">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col" className={styles.num}>
              Number
            </th>
            <th role="columnheader" scope="col">
              Project
            </th>
            <th role="columnheader" scope="col">
              Owner
            </th>
            <th role="columnheader" scope="col">
              Contractor
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {shown.map((row) => (
            <tr role="row" key={row.number}>
              <td role="cell" data-label="Number" className={styles.num}>
                {padNumber(row.number)}
              </td>
              <td role="cell" data-label="Project">
                {row.name}
              </td>
              <td role="cell" data-label="Owner">
                {showBlank(row.owner)}
              </td>
              <td role="cell" data-label="Contractor">
                {showBlank(row.contractor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
