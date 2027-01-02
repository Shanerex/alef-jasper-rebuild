"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MAIN_LINKS, QUOTE_LINK } from "./links";
import styles from "./mobile-menu.module.css";

/**
 * The menu for screens narrower than 64rem (R-3, AC-6): a button that opens the four links and
 * the quote button in a full-width panel.
 *
 * Decisions: a native `<dialog>` opened with `showModal()` gives Esc to close, focus that stays
 * inside while open, and focus back on the button after closing, with no script of our own for
 * any of it. The dialog closes when a link is chosen (the header stays mounted during
 * client-side navigation, so it would otherwise stay open on the new page), when the backdrop
 * is clicked, and when the window reaches 64rem wide: a phone turned sideways or a resized
 * window would otherwise leave the page blocked behind a menu nobody can see. The panel
 * scrolls inside itself, because a phone in landscape is only 390px tall. This is one of the
 * three client components allowed (invariant 11).
 */
export function MobileMenu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const closeWhenWide = () => {
      if (wide.matches) dialog.current?.close();
    };
    wide.addEventListener("change", closeWhenWide);
    return () => wide.removeEventListener("change", closeWhenWide);
  }, []);

  const close = () => dialog.current?.close();

  /**
   * Keeps Tab inside the open menu: from the last control it wraps to the first, and Shift+Tab
   * from the first wraps to the last. The browser alone would hand focus to its own address bar
   * there, and "focus stays inside the open menu" is what AC-6 asks for.
   */
  const keepFocusInside = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Tab") return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <button
        type="button"
        className={`aj-button aj-outline ${styles.open}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <svg className={styles.icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
        Menu
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-label="Site menu"
        onClose={() => setOpen(false)}
        onKeyDown={keepFocusInside}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        <div className={styles.panel}>
          <div className={styles.top}>
            <span className={styles.title}>Menu</span>
            <button type="button" className="aj-button aj-outline" onClick={close}>
              Close
            </button>
          </div>
          <nav className={styles.list} aria-label="Mobile">
            {MAIN_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={close}>
                {link.label}
              </Link>
            ))}
            <Link className={`aj-button ${styles.quote}`} href={QUOTE_LINK.href} onClick={close}>
              {QUOTE_LINK.label}
            </Link>
          </nav>
        </div>
      </dialog>
    </>
  );
}
