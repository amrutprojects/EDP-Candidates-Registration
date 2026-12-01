import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';

/* Lower case, trimmed, runs of spaces made one: "ABC  College " and "abc college" are the same. */
export const sameText = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();

/* Shown at most at once; typing narrows the list. */
const SHOWN = 100;

/*
 * A dropdown whose choices can be searched by typing (a combobox): the list opens on focus or typing and holds the choices
 * containing what was typed (capitals and extra spaces ignored). Arrow keys move, Enter chooses, Escape closes. The first
 * entry ('' = `all`) clears the choice; leaving the field without choosing puts back the chosen value.
 */
export default function SearchableSelect({
  label,
  all,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  /* The entry that clears the choice, e.g. "All colleges". */
  all: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const typed = text ?? '';
  const matches = useMemo(() => {
    const q = sameText(typed);
    return q ? options.filter((o) => sameText(o).includes(q)) : options;
  }, [options, typed]);
  /* '' first (All), then the matches. */
  const entries = ['', ...matches.slice(0, SHOWN)];

  const close = () => {
    setOpen(false);
    setText(null);
  };
  const choose = (v: string) => {
    onChange(v);
    close();
  };
  const move = (to: number) => {
    const next = Math.max(0, Math.min(entries.length - 1, to));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView?.({ block: 'nearest' });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
        return;
      }
      move(active + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      choose(entries[active] ?? '');
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    }
  };

  return (
    <div className="combo">
      <label htmlFor={`${id}-input`}>{label}</label>
      <input
        id={`${id}-input`}
        className="inp"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder ?? all}
        value={text ?? value}
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      {open ? (
        <ul className="combo-list" role="listbox" id={listId} ref={listRef} aria-label={label}>
          {entries.map((o, i) => (
            <li
              key={o || '\u0000all'}
              id={`${id}-${i}`}
              role="option"
              aria-selected={o === value}
              className={i === active ? 'on' : undefined}
              /* mousedown, not click: it comes before the input's blur, which closes the list. */
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              onMouseEnter={() => setActive(i)}
            >
              {o || all}
            </li>
          ))}
          {matches.length === 0 ? <li className="combo-none">No match</li> : null}
          {matches.length > SHOWN ? <li className="combo-none">Type to see more ({matches.length - SHOWN} not shown)</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
