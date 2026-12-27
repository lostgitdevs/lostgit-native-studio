# Workspace Permission Matrix & RLS Summary

| Capability | Owner | Admin | Editor | Viewer | Enforcement |
| :--- | :---: | :---: | :---: | :---: | :--- |
| View workspace & projects | Yes | Yes | Yes | Yes | `app.is_workspace_member` / `app.can_view_project` |
| Preview apps | Yes | Yes | Yes | Yes | Read-only `project_documents` SELECT policy |
| Create/Edit projects & docs | Yes | Yes | Yes | No | `save_project_document` RPC + `app.can_edit_project` |
| Upload/delete project assets | Yes | Yes | Yes | No | `project_assets` + `storage.objects` `app.can_manage_assets` |
| Create/restore versions | Yes | Yes | Yes | No | `project_versions` INSERT + `restore_project_version` RPC |
| Archive/trash projects | Yes | Yes | No | No | `projects` UPDATE policy |
| Invite & manage members | Yes | Editor/Viewer only | No | No | `workspace_members` & `workspace_invitations` RLS + Edge Fn |
| Update workspace settings | Yes | Limited | No | No | `workspaces` UPDATE RLS |
| Transfer ownership | Yes (Team) | No | No | No | `transfer_workspace_ownership` RPC |
| Delete workspace | Yes (Team) | No | No | No | `workspaces` DELETE RLS |

All permission helpers (`app.*`) live in the non-exposed `app` schema with `SECURITY DEFINER SET search_path = public, pg_temp` to avoid recursive RLS evaluation and privilege escalation.
