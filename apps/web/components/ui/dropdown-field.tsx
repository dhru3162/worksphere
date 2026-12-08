"use client";

import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { Dropdown } from "worksphere-ui/dropdown";
import styles from "./dropdown-field.module.scss";

type DropdownChoice<Value extends string> = {
  value: Value;
  label: string;
  description?: string;
  icon?: LucideIcon;
};

export function DropdownField<Value extends string>({
  label,
  value,
  choices,
  onChange,
  disabled,
}: {
  label: string;
  value: Value;
  choices: readonly DropdownChoice<Value>[];
  onChange: (value: Value) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const selected = choices.find((choice) => choice.value === value);
  const SelectedIcon = selected?.icon;

  return (
    <div className="space-y-2">
      <span id={id} className="block text-sm font-medium text-foreground">
        {label}
      </span>
      <Dropdown>
        <Dropdown.Trigger
          aria-labelledby={id + " " + id + "-value"}
          disabled={disabled}
          className={styles.trigger}
        >
          {SelectedIcon && (
            <SelectedIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted"
            />
          )}
          <span id={id + "-value"} className="min-w-0 flex-1 truncate">
            {selected?.label ?? "Select"}
          </span>
          <ChevronDown aria-hidden="true" className={styles.chevron} />
        </Dropdown.Trigger>
        <Dropdown.Popover matchTriggerWidth offset={4}>
          <Dropdown.Menu
            aria-labelledby={id}
            onAction={(key) => {
              const choice = choices.find((entry) => entry.value === key);
              if (choice && choice.value !== value) onChange(choice.value);
            }}
          >
            {choices.map(({ value: key, label, description, icon: Icon }) => (
              <Dropdown.Item
                key={key}
                id={key}
                role="menuitemradio"
                aria-checked={key === value}
                className={styles.choice}
                textValue={label}
              >
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted"
                  />
                )}
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{label}</span>
                  {description && (
                    <span className="block text-xs text-muted">
                      {description}
                    </span>
                  )}
                </span>
                {key === value && (
                  <Check
                    aria-hidden="true"
                    className="size-4 shrink-0 text-ink"
                  />
                )}
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </div>
  );
}
