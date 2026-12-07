"use client";

import { AlertDialog } from "worksphere-ui/alert-dialog";
import { Dropdown } from "worksphere-ui/dropdown";
import { Modal } from "worksphere-ui/modal";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Chip,
  Input,
  Label,
  SearchField,
  Skeleton,
  Spinner,
  Table,
  TextField,
} from "@heroui/react";
import {
  Check,
  Copy,
  LogOut,
  Mail,
  MoreHorizontal,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { invitationsApi, membersApi } from "../../lib/api/invitations";
import { useAuth } from "../../hooks/use-auth";
import { useWorkspace } from "../../hooks/use-workspace";
import { UserAvatar } from "../ui/user-avatar";
import { RoleBadge } from "../rbac/role-badge";
import { notify } from "../ui/toast-provider";
import { AccessPicker, type AccessValue } from "./access-picker";
import type {
  AssignableRole,
  CreatedInvitation,
  WorkspaceInvitation,
  WorkspaceMember,
} from "../../types/invitation";
import type { WorkspaceRole } from "../../types/workspace";

const RANK: Record<WorkspaceRole, number> = {
  GUEST: 0,
  MEMBER: 1,
  ADMIN: 2,
  OWNER: 3,
};

/** Roles the viewer may hand out — mirrors the server-side rules. */
function grantableRoles(actor: WorkspaceRole): AssignableRole[] {
  if (actor === "OWNER") return ["ADMIN", "MEMBER", "GUEST"];
  if (actor === "ADMIN") return ["MEMBER", "GUEST"];
  return [];
}

const DEFAULT_ACCESS: AccessValue = {
  role: "MEMBER",
  custom: false,
  permissions: [],
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function daysLeft(iso: string) {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
  return days <= 1 ? "Expires today" : `Expires in ${days} days`;
}

function CustomChip() {
  return (
    <Chip color="accent" size="sm" variant="secondary">
      <SlidersHorizontal className="size-3" />
      Custom
    </Chip>
  );
}

type Row =
  | { kind: "member"; id: string; member: WorkspaceMember }
  | { kind: "invite"; id: string; invite: WorkspaceInvitation };

export function MembersPanel({
  workspaceId,
  myRole,
  myPermissions,
  onChanged,
}: {
  workspaceId: string;
  myRole: WorkspaceRole;
  myPermissions: string[];
  onChanged?: () => void;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { refreshWorkspaces } = useWorkspace();

  const isManager = myRole === "OWNER" || myRole === "ADMIN";
  const roles = grantableRoles(myRole);

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState<AccessValue>(DEFAULT_ACCESS);
  const [sending, setSending] = useState(false);
  const [fresh, setFresh] = useState<CreatedInvitation | null>(null);
  const [copied, setCopied] = useState(false);

  // Edit-access modal / remove confirmation
  const [editing, setEditing] = useState<WorkspaceMember | null>(null);
  const [draft, setDraft] = useState<AccessValue | null>(null);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, i] = await Promise.all([
        membersApi.list(workspaceId),
        isManager ? invitationsApi.list(workspaceId) : Promise.resolve([]),
      ]);
      setMembers(m);
      setInvites(i);
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not load members.",
        "Members",
      );
    } finally {
      setLoading(false);
    }
  }, [workspaceId, isManager]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshAll = async () => {
    await load();
    await refreshWorkspaces();
    onChanged?.();
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify.error(
        "Copy failed — select the link and copy it manually.",
        "Clipboard",
      );
    }
  };

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    try {
      const created = await invitationsApi.create(workspaceId, {
        email: email.trim(),
        role: access.role,
        // Only sent when customised; otherwise the role defaults apply.
        permissions: access.custom ? access.permissions : undefined,
      });
      setFresh(created);
      setEmail("");
      setAccess(DEFAULT_ACCESS);
      notify.success(
        created.emailSent
          ? `Invitation emailed to ${created.invitation.email}.`
          : "Invitation created. Email could not be sent — share the link below.",
        "Invitation sent",
      );
      await load();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not send invitation.",
        "Invitation",
      );
    } finally {
      setSending(false);
    }
  };

  const startEdit = (member: WorkspaceMember) => {
    setEditing(member);
    setDraft({
      role: member.role === "OWNER" ? "MEMBER" : member.role,
      custom: member.customPermissions,
      permissions: member.customPermissions ? member.permissions : [],
    });
  };

  const saveAccess = async () => {
    if (!editing || !draft) return;
    setBusyId(editing.userId);
    try {
      await membersApi.updateAccess(
        workspaceId,
        editing.userId,
        draft.custom
          ? { role: draft.role, permissions: draft.permissions }
          : { role: draft.role, resetToRoleDefaults: true },
      );
      notify.success(`Access updated for ${editing.user.name}.`, "Access");
      setEditing(null);
      setDraft(null);
      await load();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not update access.",
        "Access",
      );
    } finally {
      setBusyId(null);
    }
  };

  const removeMember = async () => {
    if (!removing) return;
    setBusyId(removing.userId);
    try {
      await membersApi.remove(workspaceId, removing.userId);
      notify.success(`${removing.user.name} was removed.`, "Member removed");
      setRemoving(null);
      await refreshAll();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not remove member.",
        "Members",
      );
    } finally {
      setBusyId(null);
    }
  };

  const leave = async () => {
    setBusyId("self");
    try {
      await membersApi.leave(workspaceId);
      notify.info("You left the workspace.", "Workspace");
      localStorage.removeItem("worksphere_active_workspace_id");
      await refreshWorkspaces();
      router.replace("/dashboard");
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not leave workspace.",
        "Workspace",
      );
      setBusyId(null);
    }
  };

  const resend = async (invite: WorkspaceInvitation) => {
    setBusyId(invite.id);
    try {
      const created = await invitationsApi.resend(workspaceId, invite.id);
      setFresh(created);
      setInviteOpen(true);
      notify.success(
        created.emailSent
          ? "Invitation re-sent."
          : "New link created — email could not be sent.",
        "Invitation",
      );
      await load();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not resend.",
        "Invitation",
      );
    } finally {
      setBusyId(null);
    }
  };

  const revoke = async (invite: WorkspaceInvitation) => {
    setBusyId(invite.id);
    try {
      await invitationsApi.revoke(workspaceId, invite.id);
      notify.info(`Invitation for ${invite.email} revoked.`, "Invitation");
      await load();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not revoke.",
        "Invitation",
      );
    } finally {
      setBusyId(null);
    }
  };

  const rows: Row[] = useMemo(() => {
    const term = search.trim().toLowerCase();
    const memberRows: Row[] = members
      .filter(
        (m) =>
          !term ||
          m.user.name.toLowerCase().includes(term) ||
          m.user.email.toLowerCase().includes(term),
      )
      .map((member) => ({ kind: "member", id: member.userId, member }));
    const inviteRows: Row[] = invites
      .filter((i) => !term || i.email.toLowerCase().includes(term))
      .map((invite) => ({ kind: "invite", id: invite.id, invite }));
    return [...memberRows, ...inviteRows];
  }, [members, invites, search]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          aria-label="Search members"
          value={search}
          onChange={setSearch}
          className="w-full sm:max-w-xs"
        >
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Search by name or email" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <div className="flex items-center gap-2">
          {myRole !== "OWNER" && (
            <Button
              variant="secondary"
              isPending={busyId === "self"}
              onPress={leave}
            >
              <LogOut className="size-4" />
              Leave
            </Button>
          )}
          {isManager && (
            <Button
              onPress={() => {
                setFresh(null);
                setInviteOpen(true);
              }}
            >
              <UserPlus className="size-4" />
              Invite people
            </Button>
          )}
        </div>
      </div>

      {/* Members + pending invitations */}
      <Table variant="secondary">
        <Table.ScrollContainer>
          <Table.Content aria-label="Workspace members" className="min-w-170">
            <Table.Header>
              <Table.Column isRowHeader>Member</Table.Column>
              <Table.Column>Joined</Table.Column>
              <Table.Column>Status</Table.Column>
              <Table.Column>Role</Table.Column>
              <Table.Column className="text-end">Actions</Table.Column>
            </Table.Header>
            <Table.Body
              renderEmptyState={() => (
                <p className="py-10 text-center text-sm text-muted">
                  {loading
                    ? "Loading members…"
                    : search
                      ? "No one matches your search."
                      : "No members yet."}
                </p>
              )}
            >
              {rows.map((row) => {
                if (row.kind === "member") {
                  const m = row.member;
                  const isSelf = m.userId === user?.id;
                  const manageable =
                    isManager && !isSelf && RANK[myRole] > RANK[m.role];
                  return (
                    <Table.Row key={row.id} id={row.id}>
                      <Table.Cell>
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            src={m.user.avatarUrl}
                            name={m.user.name}
                            email={m.user.email}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {m.user.name}
                              {isSelf && (
                                <span className="ml-1.5 text-xs font-normal text-muted">
                                  (you)
                                </span>
                              )}
                            </p>
                            <p className="truncate font-mono text-xs text-muted">
                              {m.user.email}
                            </p>
                          </div>
                        </div>
                      </Table.Cell>
                      <Table.Cell className="whitespace-nowrap text-muted">
                        {formatDate(m.joinedAt)}
                      </Table.Cell>
                      <Table.Cell>
                        <Chip color="success" size="sm" variant="soft">
                          Active
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="flex flex-wrap items-center gap-1.5">
                          <RoleBadge role={m.role} />
                          {m.customPermissions && <CustomChip />}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex justify-end">
                          {manageable && (
                            <Dropdown>
                              <Dropdown.Trigger
                                className="ws-trigger ws-trigger--icon"
                                aria-label={`Actions for ${m.user.name}`}
                              >
                                <MoreHorizontal className="size-4" />
                              </Dropdown.Trigger>
                              <Dropdown.Popover placement="bottom end">
                                <Dropdown.Menu
                                  onAction={(key) => {
                                    if (key === "edit") startEdit(m);
                                    if (key === "remove") setRemoving(m);
                                  }}
                                >
                                  <Dropdown.Item
                                    id="edit"
                                    textValue="Edit access"
                                  >
                                    <SlidersHorizontal className="size-4 text-muted" />
                                    <Label>Edit access</Label>
                                  </Dropdown.Item>
                                  <Dropdown.Item
                                    id="remove"
                                    textValue="Remove from workspace"
                                    variant="danger"
                                  >
                                    <Trash2 className="size-4 text-danger" />
                                    <Label>Remove from workspace</Label>
                                  </Dropdown.Item>
                                </Dropdown.Menu>
                              </Dropdown.Popover>
                            </Dropdown>
                          )}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  );
                }

                const inv = row.invite;
                return (
                  <Table.Row key={row.id} id={row.id}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-default text-muted">
                          <Mail className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-mono text-sm">
                            {inv.email}
                          </p>
                          <p className="text-xs text-muted">
                            Invited by {inv.invitedBy.name}
                          </p>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell className="whitespace-nowrap text-muted">
                      {daysLeft(inv.expiresAt)}
                    </Table.Cell>
                    <Table.Cell>
                      <Chip color="warning" size="sm" variant="soft">
                        Invited
                      </Chip>
                    </Table.Cell>
                    <Table.Cell>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <RoleBadge role={inv.role} />
                        {inv.customPermissions && <CustomChip />}
                      </span>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <Button
                          isIconOnly
                          variant="ghost"
                          size="sm"
                          aria-label={`Resend invitation to ${inv.email}`}
                          isDisabled={busyId === inv.id}
                          onPress={() => void resend(inv)}
                        >
                          <RefreshCw className="size-4" />
                        </Button>
                        <Button
                          isIconOnly
                          variant="ghost"
                          size="sm"
                          aria-label={`Revoke invitation for ${inv.email}`}
                          isDisabled={busyId === inv.id}
                          onPress={() => void revoke(inv)}
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>

      {loading && <Skeleton className="h-10 rounded-card" aria-busy="true" />}

      {/* Invite modal */}
      <Modal>
        <Modal.Backdrop isOpen={inviteOpen} onOpenChange={setInviteOpen}>
          <Modal.Container scroll="inside">
            <Modal.Dialog className="sm:max-w-2xl">
              <Modal.CloseTrigger />
              <form onSubmit={sendInvite}>
                <Modal.Header className="flex-row! items-start! gap-3! py-4!">
                  <Modal.Icon className="size-8! shrink-0 bg-soft text-ink">
                    <UserPlus className="size-4" />
                  </Modal.Icon>
                  <div className="min-w-0 space-y-1">
                    <Modal.Heading className="text-base!">
                      Invite people
                    </Modal.Heading>
                    <p className="text-xs leading-5 text-muted">
                      They get a link to join. No workspace of their own is
                      needed.
                    </p>
                  </div>
                </Modal.Header>
                <Modal.Body className="space-y-4">
                  <TextField
                    isRequired
                    type="email"
                    value={email}
                    onChange={setEmail}
                    isDisabled={sending}
                    autoFocus
                  >
                    <Label>Email address</Label>
                    <Input placeholder="teammate@company.com" />
                  </TextField>

                  <AccessPicker
                    value={access}
                    onChange={setAccess}
                    grantableRoles={roles}
                    actorPermissions={myPermissions}
                    disabled={sending}
                  />

                  {fresh && (
                    <div className="flex items-center gap-2 rounded-card border border-border bg-surface-secondary p-2 pl-3">
                      <p className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
                        {fresh.inviteUrl}
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => void copy(fresh.inviteUrl)}
                      >
                        {copied ? (
                          <Check className="size-3.5 text-success" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        {copied ? "Copied" : "Copy link"}
                      </Button>
                    </div>
                  )}
                </Modal.Body>
                <Modal.Footer>
                  <Button data-ws-close variant="tertiary">
                    {fresh ? "Done" : "Cancel"}
                  </Button>
                  <Button
                    type="submit"
                    isPending={sending}
                    isDisabled={!email.trim()}
                  >
                    {({ isPending }) => (
                      <>
                        {isPending ? (
                          <Spinner color="current" size="sm" />
                        ) : (
                          <Mail className="size-4" />
                        )}
                        Send invite
                      </>
                    )}
                  </Button>
                </Modal.Footer>
              </form>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Edit access modal */}
      <Modal>
        <Modal.Backdrop
          isOpen={editing !== null}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
              setDraft(null);
            }
          }}
        >
          <Modal.Container scroll="inside">
            <Modal.Dialog className="sm:max-w-2xl">
              <Modal.CloseTrigger />
              <Modal.Header className="flex-row! items-start! gap-3! py-4!">
                <Modal.Icon className="size-8! shrink-0 bg-soft text-ink">
                  <SlidersHorizontal className="size-4" />
                </Modal.Icon>
                <div className="min-w-0 space-y-1">
                  <Modal.Heading className="text-base!">
                    Edit access
                  </Modal.Heading>
                  {editing && (
                    <p className="text-xs leading-5 text-muted">
                      {editing.user.name} · {editing.user.email}
                    </p>
                  )}
                </div>
              </Modal.Header>
              <Modal.Body>
                {draft && (
                  <AccessPicker
                    value={draft}
                    onChange={setDraft}
                    grantableRoles={roles}
                    actorPermissions={myPermissions}
                    disabled={busyId === editing?.userId}
                  />
                )}
              </Modal.Body>
              <Modal.Footer>
                <Button data-ws-close variant="tertiary">
                  Cancel
                </Button>
                <Button
                  isPending={busyId === editing?.userId}
                  onPress={() => void saveAccess()}
                >
                  Save access
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Remove confirmation */}
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={removing !== null}
          onOpenChange={(open) => {
            if (!open) setRemoving(null);
          }}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-100">
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>
                  Remove {removing?.user.name}?
                </AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>
                  They lose access to this workspace immediately, and their task
                  assignments here are cleared. You can invite them again later.
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button data-ws-close variant="tertiary">
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  isPending={busyId === removing?.userId}
                  onPress={() => void removeMember()}
                >
                  Remove member
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}
