"use client";
import {
  createContext,
  useContext,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import {
  FloatingRoot,
  FloatingTrigger,
  FloatingContent,
  MENU_ITEM_SELECTOR,
} from "./floating-core";
import { useOverlay, type OverlayProps } from "./overlay-core";
export type { OverlayProps as DropdownProps } from "./overlay-core";
export type { FloatingContentProps as DropdownPopoverProps } from "./floating-core";
const MenuContext = createContext<{
  onAction?: (key: string | number) => void;
}>({});
export interface DropdownMenuProps extends HTMLAttributes<HTMLDivElement> {
  onAction?: (key: string | number) => void;
}
function Menu({
  children,
  onAction,
  onKeyDown,
  className = "",
  ...props
}: DropdownMenuProps) {
  const query = useRef("");
  const lastKey = useRef(0);
  const state = useOverlay();
  return (
    <MenuContext.Provider value={{ onAction }}>
      <div
        role="menu"
        aria-labelledby={state.trigger.current?.id}
        {...props}
        className={`ws-dropdown-menu ${className}`}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          const items = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              MENU_ITEM_SELECTOR,
            ),
          );
          const current = items.indexOf(document.activeElement as HTMLElement);
          let next = -1;
          if (event.key === "ArrowDown") next = (current + 1) % items.length;
          else if (event.key === "ArrowUp")
            next = (current - 1 + items.length) % items.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = items.length - 1;
          else if (event.key === "Tab") {
            state.setOpen(false);
            state.trigger.current?.focus();
            return;
          } else if (
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            event.key !== " "
          ) {
            const now = Date.now();
            query.current =
              (now - lastKey.current < 500 ? query.current : "") +
              event.key.toLowerCase();
            lastKey.current = now;
            const ordered = [
              ...items.slice(current + 1),
              ...items.slice(0, current + 1),
            ];
            const match = ordered.find((item) =>
              (item.dataset.textValue ?? item.textContent ?? "")
                .trim()
                .toLowerCase()
                .startsWith(query.current),
            );
            if (match) {
              event.preventDefault();
              match.focus();
            }
            return;
          }
          const nextItem = items[next];
          if (nextItem) {
            event.preventDefault();
            nextItem.focus();
          }
        }}
      >
        {children}
      </div>
    </MenuContext.Provider>
  );
}
export interface DropdownItemProps extends Omit<
  HTMLAttributes<HTMLButtonElement>,
  "id"
> {
  id: string | number;
  textValue?: string;
  variant?: "default" | "danger";
  isDisabled?: boolean;
  children: ReactNode;
}
function Item({
  id,
  textValue,
  variant = "default",
  isDisabled,
  children,
  className = "",
  onClick,
  ...props
}: DropdownItemProps) {
  const state = useOverlay();
  const { onAction } = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={isDisabled || undefined}
      data-text-value={textValue}
      data-variant={variant}
      {...props}
      className={`ws-dropdown-item ${className}`}
      onClick={(event) => {
        if (isDisabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
        if (!event.defaultPrevented) {
          state.setOpen(false);
          state.trigger.current?.focus();
          onAction?.(id);
        }
      }}
    >
      {children}
    </button>
  );
}
function Section(props: HTMLAttributes<HTMLDivElement>) {
  return <div role="group" {...props} />;
}
function Root(props: OverlayProps) {
  return <FloatingRoot kind="menu" {...props} />;
}
export const Dropdown = Object.assign(Root, {
  Root,
  Trigger: FloatingTrigger,
  Popover: FloatingContent,
  Menu,
  Item,
  Section,
});
