"use client";

import { Check, Search } from "lucide-react";
import { useState } from "react";
import { UserAvatar } from "../../../components/ui/user-avatar";
import type { Person } from "./chat-conversation";
import styles from "./chat.module.scss";

export function MemberSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.searchField}>
      <Search aria-hidden="true" className="size-4 shrink-0 text-subtle" />
      <input
        className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-subtle"
        aria-label="Search workspace members"
        placeholder="Search by name"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function ChatMemberPicker({
  people,
  selected,
  disabled,
  toggle,
}: {
  people: Person[];
  selected: string[];
  disabled: boolean;
  toggle: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase();
  const results = people.filter(({ name }) =>
    name.toLocaleLowerCase().includes(search),
  );

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-sm font-medium text-foreground">
        Members{" "}
        {selected.length > 0 && (
          <span className="ms-1 text-xs text-muted">
            {selected.length} selected
          </span>
        )}
      </legend>
      <MemberSearch value={query} onChange={setQuery} />
      <ul className={styles.memberPicker}>
        {results.slice(0, 20).map((person) => {
          const checked = selected.includes(person.id);
          return (
            <li key={person.id}>
              <button
                type="button"
                className={styles.memberPickerChoice}
                aria-pressed={checked}
                disabled={disabled || (selected.length >= 49 && !checked)}
                onClick={() => toggle(person.id)}
              >
                <UserAvatar
                  size="sm"
                  name={person.name}
                  src={person.avatarUrl}
                />
                <span className="min-w-0 flex-1 truncate text-start">
                  {person.name}
                </span>
                <span className={styles.memberCheck} aria-hidden="true">
                  {checked && <Check className="size-3.5" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!results.length && (
        <p className="text-sm text-muted">
          {search
            ? "No matching members."
            : "No workspace members are available."}
        </p>
      )}
      {results.length > 20 && (
        <p className="text-xs text-muted">
          Refine your search to see more people.
        </p>
      )}
    </fieldset>
  );
}
