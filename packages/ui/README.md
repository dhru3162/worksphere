# worksphere-ui

WorkSphere's shared presentation package. Runtime dependencies are React and React DOM only. Components, keyboard handling, positioning, and motion are implemented here; no UI or animation library is required. Tailwind utilities are supported through the consuming app?s build; add `@source "../../../packages/ui/src"` to `apps/web/app/globals.css` to scan shared components.

Import the skin once, after your application styles/framework reset:

```css
@import "worksphere-ui/overlay-styles.css";
```

The application supplies `--bg`, `--surface`, `--raised`, `--overlay`, `--line`, `--line2`, `--text`, `--text2`, `--text3`, `--accent`, `--ink`, `--soft`, `--on`, `--ok`, `--bad`, `--backdrop`, `--radius-sm`, `--radius-md`, `--radius-lg`, and `--font-sans`. Overlay styles contain no color literals. Updating the application theme updates every overlay.

## Modal and confirmation

```tsx
import { Button, Modal } from "worksphere-ui";

<Modal isOpen={open} onOpenChange={setOpen}>
  <Modal.Backdrop>
    <Modal.Container size="md" placement="center">
      <Modal.Dialog>
        <Modal.CloseTrigger />
        <Modal.Header>
          <Modal.Heading>Edit workspace</Modal.Heading>
          <p>Update the details shown to your team.</p>
        </Modal.Header>
        <Modal.Body>{/* your form fields */}</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" data-ws-close>
            Cancel
          </Button>
          <Button onClick={save}>Save changes</Button>
        </Modal.Footer>
      </Modal.Dialog>
    </Modal.Container>
  </Modal.Backdrop>
</Modal>;
```

Keep the root/backdrop mounted and toggle `isOpen` so the exit animation can finish. `defaultOpen` on the root supports uncontrolled state. For an uncontrolled opener use `<Modal.Trigger>Open</Modal.Trigger>`. Native `<dialog>` provides focus containment, page inertness and Escape handling. Nested dialogs restore focus and keep scrolling locked until the last dialog finishes closing.

`Modal.Container` sizes: `xs`, `sm`, `md`, `lg`, `cover`, `full`; placements: `center`, `top`, `bottom`, `auto` (center). Content scrolls within the body by default, retaining its heading and footer. Set `scroll="outside"` to scroll the entire dialog within its backdrop. Add an accessible `aria-label` on `Dialog` when omitting `Heading`. A custom heading ID must be paired with `Dialog aria-labelledby`.

`AlertDialog` exposes the same parts for destructive confirmations. It uses `role="alertdialog"` and defaults to ignoring backdrop clicks. `isDismissable={false}` and `isKeyboardDismissDisabled` are available on either backdrop. `Icon status` accepts `accent`, `default`, `success`, `warning`, or `danger`.

Use `data-ws-close` on a native or application button to dismiss its containing dialog. Close actions should be `type="button"` inside forms; submit actions close through controlled state after the actual operation succeeds.

## Drawer

```tsx
import { Drawer } from "worksphere-ui/drawer";

<Drawer isOpen={open} onOpenChange={setOpen}>
  <Drawer.Backdrop>
    <Drawer.Content placement="right">
      <Drawer.Dialog>
        <Drawer.CloseTrigger />
        <Drawer.Header>
          <Drawer.Heading>Details</Drawer.Heading>
        </Drawer.Header>
        <Drawer.Body>{children}</Drawer.Body>
        <Drawer.Footer>{actions}</Drawer.Footer>
      </Drawer.Dialog>
    </Drawer.Content>
  </Drawer.Backdrop>
</Drawer>;
```

Drawer placement accepts `left`, `right`, `top`, or `bottom`. It slides its panel on entry and exit; it does not provide drag gestures.

## Dropdown and rich popover

```tsx
import { Dropdown, Popover } from "worksphere-ui";

<Dropdown>
  <Dropdown.Trigger className="ws-trigger">Actions</Dropdown.Trigger>
  <Dropdown.Popover placement="bottom end">
    <Dropdown.Menu aria-label="Workspace actions" onAction={handleAction}>
      <Dropdown.Item id="edit" textValue="Edit workspace">Edit workspace</Dropdown.Item>
      <Dropdown.Item id="delete" variant="danger">Delete workspace</Dropdown.Item>
    </Dropdown.Menu>
  </Dropdown.Popover>
</Dropdown>

<Popover>
  <Popover.Trigger className="ws-trigger">Details</Popover.Trigger>
  <Popover.Content placement="bottom start" offset={8}>
    <Popover.Dialog>
      <Popover.Heading>Workspace details</Popover.Heading>
      <Popover.Body>{children}</Popover.Body>
      <Popover.Footer>{actions}</Popover.Footer>
    </Popover.Dialog>
  </Popover.Content>
</Popover>
```

Use the package's explicit `Trigger` components; arbitrary child buttons do not implicitly open an overlay. Dropdown items support `isDisabled`, `textValue` for typeahead, and `default`/`danger` variants. Arrow keys, Home/End, Enter/Space and typeahead navigate/select; Escape dismisses and returns focus. Outside clicks and focus departure dismiss floating panels. Nested submenus are not provided.

Floating panels flip/clamp to the viewport and follow anchor resize/scroll. They portal within a native dialog when their trigger is inside one, keeping them visible and interactive. Popovers also expose optional `Header`, `Body`, `Footer`, and `Arrow` parts. Label a popover dialog if it has no heading.

## Motion

`--ws-overlay-enter` / `--ws-overlay-exit`: dialog zoom/fade (240ms/180ms).
`--ws-drawer-enter` / `--ws-drawer-exit`: edge slides (300ms/240ms).
`--ws-floating-enter` / `--ws-floating-exit`: anchored scale/fade (180ms/140ms).

These variables and the `--ws-overlay-ease-in` / `--ws-overlay-ease-out` curves can be overridden in the app. Exit presence reads the configured duration before unmounting. `prefers-reduced-motion` disables animated movement. No request, user, permission or other business state belongs in this package.

## Shared scroll rail

Modal, confirmation and drawer bodies use the shared `ScrollArea` automatically. Headers and footers stay fixed, and document scrolling stays locked through the closing animation. The page rail hides while a dialog is open.

```tsx
import { PageScrollbar, ScrollArea } from "worksphere-ui/scroll-area";

// Mount once in the application layout.
<PageScrollbar />

// Use a bounded height (or a shrinking flex/grid parent) for independent content.
<ScrollArea className="h-80" viewportClassName="space-y-4 p-6"
  viewportProps={{ "aria-label": "Activity", role: "region" }}>
  {children}
</ScrollArea>
```

`ScrollRail` is also exported for an existing scroll viewport using its `target` ref. The rail supports thumb dragging, track clicks and wheel scrolling with a default arrow cursor and no percentage pill. Keyboard and touch scrolling remain native; touch pointers and forced-colors mode retain the native scrollbar. All colors use the application theme variables and the same global stylesheet import as overlays.
