import { Users } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { Paginated, UserDTO } from "@/lib/dto";
import type { UserListParams } from "@/lib/schemas/users";
import type { SearchParamsInput } from "@/lib/url-state";
import { AddUserButton } from "./add-user-button";
import { UserRowActions } from "./user-row-actions";
import { UserStatusBadge } from "./user-status-badge";

const PATH = "/admin/users";

function columns(currentUserId: string): Column<UserDTO>[] {
  return [
    {
      id: "name",
      header: "User",
      sortKey: "name",
      cell: (user) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={user.name} email={user.email} src={user.imageUrl} />
          <div className="min-w-0">
            <Link
              href={`/admin/users/${user.id}`}
              className="block truncate rounded-md font-medium hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
            >
              {user.name ?? "Unnamed"}
              {user.id === currentUserId ? (
                <Badge variant="secondary" className="ml-2 align-middle">
                  You
                </Badge>
              ) : null}
            </Link>
            <span className="block truncate text-xs text-muted-foreground">
              {user.email}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: "role",
      header: "Role",
      sortKey: "role",
      cell: (u) => ROLE_LABELS[u.role],
    },
    {
      id: "status",
      header: "Status",
      sortKey: "status",
      cell: (u) => <UserStatusBadge status={u.status} />,
    },
    {
      id: "lastLoginAt",
      header: "Last sign-in",
      sortKey: "lastLoginAt",
      cell: (user) =>
        user.lastLoginAt ? (
          <time
            dateTime={user.lastLoginAt}
            title={formatDateTime(user.lastLoginAt)}
            className="text-muted-foreground"
          >
            {formatRelative(user.lastLoginAt)}
          </time>
        ) : (
          <span className="text-muted-foreground">Never</span>
        ),
    },
    {
      id: "createdAt",
      header: "Created",
      sortKey: "createdAt",
      cell: (user) => (
        <time dateTime={user.createdAt} className="text-muted-foreground">
          {formatDateTime(user.createdAt)}
        </time>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      srOnlyHeader: true,
      align: "right",
      cell: (user) => (
        <UserRowActions user={user} isSelf={user.id === currentUserId} />
      ),
    },
  ];
}

export function UsersTable({
  data,
  params,
  searchParams,
  currentUserId,
}: {
  data: Paginated<UserDTO>;
  params: UserListParams;
  searchParams: SearchParamsInput;
  currentUserId: string;
}) {
  const filtered = Boolean(params.searchTerm || params.status);
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      {data.meta.total === 0 ? (
        <EmptyState
          icon={Users}
          title={filtered ? "No users match your filters" : "No users yet"}
          description={
            filtered
              ? "Try a different search or clear the filters."
              : "Add the first user to get started."
          }
          action={
            filtered ? (
              <ButtonLink href={PATH} variant="outline">
                Clear filters
              </ButtonLink>
            ) : (
              <AddUserButton />
            )
          }
        />
      ) : (
        <>
          <DataTable
            caption="Users"
            columns={columns(currentUserId)}
            rows={data.data}
            getRowId={(user) => user.id}
            pathname={PATH}
            searchParams={searchParams}
            sortBy={params.sortBy}
            sortOrder={params.sortOrder}
          />
          <Pagination
            pathname={PATH}
            searchParams={searchParams}
            meta={data.meta}
          />
        </>
      )}
    </Card>
  );
}
