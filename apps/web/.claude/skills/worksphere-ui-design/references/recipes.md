# HeroUI recipes

Use Forest on Obsidian / Linen tokens from `tokens.md`; these snippets describe component composition, not an alternate palette.

All snippets are client components (`'use client'`). Icons come from `lucide-react`.

## Page header + section card

```tsx
import { Card } from "@heroui/react";
import { PageHeader } from "@/components/ui/page-header"; // relative path in this repo

<div className="space-y-6 animate-neu-enter">
  <PageHeader
    title="Projects"
    description="Everything your team is building."
    actions={<Button>New project</Button>}
  />
  <Card className="gap-4 p-5 sm:p-6">…</Card>
</div>;
```

## KPI cards

```tsx
<section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
  <StatCard
    icon={Users}
    label="Members"
    value={12}
    hint="People with access"
    href="/settings/members"
  />
</section>
```

## Table with row actions and empty state

```tsx
<Table variant="secondary">
  <Table.ScrollContainer>
    <Table.Content aria-label="Projects" className="min-w-170">
      <Table.Header>
        <Table.Column isRowHeader>Name</Table.Column>
        <Table.Column>Status</Table.Column>
        <Table.Column className="text-end">Actions</Table.Column>
      </Table.Header>
      <Table.Body
        renderEmptyState={() => (
          <p className="py-10 text-center text-sm text-muted">
            No projects yet.
          </p>
        )}
      >
        {rows.map((r) => (
          <Table.Row key={r.id} id={r.id}>
            <Table.Cell>{r.name}</Table.Cell>
            <Table.Cell>
              <Chip color="success" size="sm" variant="soft">
                Active
              </Chip>
            </Table.Cell>
            <Table.Cell>
              <div className="flex justify-end">
                <Dropdown>
                  <Button
                    isIconOnly
                    variant="ghost"
                    size="sm"
                    aria-label={`Actions for ${r.name}`}
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                  <Dropdown.Popover placement="bottom end">
                    <Dropdown.Menu
                      onAction={(key) => key === "delete" && askDelete(r)}
                    >
                      <Dropdown.Item id="edit" textValue="Edit">
                        <Pencil className="size-4 text-muted" />
                        <Label>Edit</Label>
                      </Dropdown.Item>
                      <Dropdown.Item
                        id="delete"
                        textValue="Delete"
                        variant="danger"
                      >
                        <Trash2 className="size-4 text-danger" />
                        <Label>Delete</Label>
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown>
              </div>
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Content>
  </Table.ScrollContainer>
</Table>
```

## Form modal (controlled)

```tsx
<Modal>
  <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
    <Modal.Container scroll="outside">
      <Modal.Dialog className="sm:max-w-md">
        <Modal.CloseTrigger />
        <form onSubmit={submit}>
          <Modal.Header>
            <Modal.Icon className="bg-soft text-ink">
              <Plus className="size-5" />
            </Modal.Icon>
            <Modal.Heading>Create project</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="space-y-4">
            <TextField
              isRequired
              value={name}
              onChange={setName}
              isInvalid={!!error}
            >
              <Label>Name</Label>
              <Input placeholder="Website redesign" />
              <FieldError>{error}</FieldError>
            </TextField>
          </Modal.Body>
          <Modal.Footer>
            <Button slot="close" variant="tertiary">
              Cancel
            </Button>
            <Button type="submit" isPending={saving}>
              Create
            </Button>
          </Modal.Footer>
        </form>
      </Modal.Dialog>
    </Modal.Container>
  </Modal.Backdrop>
</Modal>
```

## Destructive confirmation

```tsx
<AlertDialog>
  <AlertDialog.Backdrop
    isOpen={!!target}
    onOpenChange={(o) => !o && setTarget(null)}
  >
    <AlertDialog.Container>
      <AlertDialog.Dialog className="sm:max-w-100">
        <AlertDialog.CloseTrigger />
        <AlertDialog.Header>
          <AlertDialog.Icon status="danger" />
          <AlertDialog.Heading>Delete {target?.name}?</AlertDialog.Heading>
        </AlertDialog.Header>
        <AlertDialog.Body>
          <p>This permanently deletes it and cannot be undone.</p>
        </AlertDialog.Body>
        <AlertDialog.Footer>
          <Button slot="close" variant="tertiary">
            Cancel
          </Button>
          <Button variant="danger" isPending={busy} onPress={confirm}>
            Delete
          </Button>
        </AlertDialog.Footer>
      </AlertDialog.Dialog>
    </AlertDialog.Container>
  </AlertDialog.Backdrop>
</AlertDialog>
```

## Searchable popover list

See `components/workspaces/workspace-switcher.tsx` (`Popover` + `Popover.Content placement` + `SearchField`).

## Inline form fields in a card

```tsx
<Card className="p-5 sm:p-6">
  <form onSubmit={save} className="space-y-4">
    <TextField value={name} onChange={setName} fullWidth>
      <Label>Name</Label>
      <Input />
    </TextField>
    <TextField value={bio} onChange={setBio} fullWidth>
      <Label>Description</Label>
      <TextArea rows={4} />
      <Description>Shown on the dashboard.</Description>
    </TextField>
    <div className="flex justify-end">
      <Button type="submit" isPending={saving} isDisabled={!dirty}>
        Save changes
      </Button>
    </div>
  </form>
</Card>
```

## Switch / Checkbox / Radio

```tsx
<Switch isSelected={on} onChange={setOn}>
  <Switch.Content><Label>Email notifications</Label><Description>Weekly digest.</Description></Switch.Content>
  <Switch.Control><Switch.Thumb /></Switch.Control>
</Switch>

<Checkbox isSelected={v} onChange={setV}>
  <Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Label</Checkbox.Content>
</Checkbox>
```

## Link styled as a button

```tsx
import { buttonVariants } from "@heroui/react";
<Link
  href="/settings/members"
  className={buttonVariants({ variant: "primary" })}
>
  Invite people
</Link>;
```

## Loading, empty, error

- Content: `<Skeleton className="h-12 rounded-control" />` repeated to match the final rows.
- Action: `<Button isPending={saving}>Save</Button>`.
- Empty: centred `text-sm text-muted` sentence + one clear action.
- Inline error: `<Alert status="danger"><Alert.Indicator /><Alert.Content><Alert.Title>…</Alert.Title><Alert.Description>…</Alert.Description></Alert.Content></Alert>`.
- Transient result: `notify.success("Saved", "Workspace")`.

## Status chip colours

owner → `accent` · admin → `warning` · member/active → `success` · guest/neutral → `default` · pending → `warning` · failed → `danger`. Use `RoleBadge` for workspace roles.
