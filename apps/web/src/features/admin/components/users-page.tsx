import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Badge } from "@sohizi/ui/badge"
import { Button } from "@sohizi/ui/button"
import { Input } from "@sohizi/ui/input"
import { Label } from "@sohizi/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@sohizi/ui/table"
import { GrantCreditsDialog } from "./grant-credits-dialog"
import type { AdminCreditTargetType } from "../types"
import { authClient, useSession } from "@/lib/auth-client"
import { getErrorMessage } from "@/lib/errors"

const PAGE_SIZE = 20

type SearchField = "email" | "name"

type AdminUserRow = {
  id: string
  name: string
  email: string
  emailVerified: boolean
  role?: string | null
  banned?: boolean | null
  createdAt: string | Date
}

const formatDate = (value: string | Date | null | undefined) => {
  if (!value) return "—"
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString()
}

const isUserAdmin = (role: string | null | undefined) => {
  if (!role) return false
  return role
    .split(",")
    .map((part) => part.trim())
    .includes("admin")
}

export function UsersPage() {
  const { data: session } = useSession()
  const currentUserId = session?.user.id

  const [searchInput, setSearchInput] = useState("")
  const [submittedSearch, setSubmittedSearch] = useState("")
  const [searchField, setSearchField] = useState<SearchField>("email")
  const [pageIndex, setPageIndex] = useState(0)
  const [impersonatingUserId, setImpersonatingUserId] = useState<string | null>(
    null,
  )
  const [actionError, setActionError] = useState<string | null>(null)
  const [grantDialogOpen, setGrantDialogOpen] = useState(false)
  const [grantInitialTarget, setGrantInitialTarget] = useState<{
    targetType: AdminCreditTargetType
    targetValue: string
  } | null>(null)

  const openGrantCreditsDialog = (target?: {
    targetType: AdminCreditTargetType
    targetValue: string
  }) => {
    setGrantInitialTarget(target ?? null)
    setGrantDialogOpen(true)
  }

  const offset = pageIndex * PAGE_SIZE

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: [
      "admin",
      "users",
      {
        searchValue: submittedSearch,
        searchField,
        limit: PAGE_SIZE,
        offset,
      },
    ] as const,
    queryFn: async () => {
      const response = await authClient.admin.listUsers({
        query: {
          limit: PAGE_SIZE,
          offset,
          sortBy: "createdAt",
          sortDirection: "desc",
          ...(submittedSearch
            ? {
                searchValue: submittedSearch,
                searchField,
                searchOperator: "contains" as const,
              }
            : {}),
        },
      })
      if (response.error) {
        throw new Error(response.error.message || "Failed to load users")
      }
      return {
        users: response.data.users,
        total: response.data.total,
      }
    },
    placeholderData: keepPreviousData,
  })

  const users = data?.users ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPageIndex(0)
    setSubmittedSearch(searchInput.trim())
  }

  const handleClearSearch = () => {
    setSearchInput("")
    setSubmittedSearch("")
    setPageIndex(0)
  }

  const handleImpersonate = async (targetUser: AdminUserRow) => {
    if (impersonatingUserId) return
    setActionError(null)
    setImpersonatingUserId(targetUser.id)

    try {
      const { error: impersonateError } =
        await authClient.admin.impersonateUser({
          userId: targetUser.id,
        })

      if (impersonateError) {
        setActionError(impersonateError.message || "Failed to impersonate user")
        setImpersonatingUserId(null)
        return
      }

      window.location.assign("/")
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to impersonate user"))
      setImpersonatingUserId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            id="users-table-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Users
          </h1>
          <p className="text-sm text-muted-foreground">
            Browse registered accounts and log in as a user to inspect their
            workspace.
          </p>
        </div>
        <Button type="button" onClick={() => openGrantCreditsDialog()}>
          Add credits
        </Button>
      </div>

      <search>
        <form
          onSubmit={handleSearchSubmit}
          aria-labelledby="users-table-heading"
          className="flex flex-wrap items-end gap-4 rounded-xl border p-4"
        >
          <div className="flex min-w-64 flex-1 flex-col gap-1.5">
            <Label htmlFor="admin-user-search">Search users</Label>
            <Input
              id="admin-user-search"
              name="q"
              type="search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value)
                if (actionError) setActionError(null)
              }}
              placeholder={
                searchField === "email"
                  ? "Filter by email address…"
                  : "Filter by name…"
              }
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
            />
          </div>

          <fieldset className="flex items-center gap-4 rounded-lg border px-3 py-2">
            <legend className="px-1 text-xs text-muted-foreground">
              Search by
            </legend>
            <div className="flex items-center gap-1.5">
              <input
                id="search-field-email"
                type="radio"
                name="searchField"
                value="email"
                checked={searchField === "email"}
                onChange={() => setSearchField("email")}
                className="accent-primary"
              />
              <Label
                htmlFor="search-field-email"
                className="cursor-pointer text-xs font-normal"
              >
                Email
              </Label>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                id="search-field-name"
                type="radio"
                name="searchField"
                value="name"
                checked={searchField === "name"}
                onChange={() => setSearchField("name")}
                className="accent-primary"
              />
              <Label
                htmlFor="search-field-name"
                className="cursor-pointer text-xs font-normal"
              >
                Name
              </Label>
            </div>
          </fieldset>

          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" disabled={isFetching}>
              Search
            </Button>
            {submittedSearch ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleClearSearch}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </form>
      </search>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading users…</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(error, "Failed to load users")}
        </p>
      ) : null}
      {actionError ? (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      ) : null}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="users-table-heading"
        className="overflow-x-auto rounded-xl border"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Verified</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((userRow) => {
              const isSelf = userRow.id === currentUserId
              const isTargetAdmin = isUserAdmin(userRow.role)
              const canImpersonate = !isSelf && !isTargetAdmin
              const isRowImpersonating = impersonatingUserId === userRow.id

              return (
                <TableRow key={userRow.id}>
                  <TableCell className="font-medium text-sm">
                    {userRow.name || "—"}
                    {isSelf ? (
                      <span className="ml-2 text-xs text-muted-foreground">
                        (you)
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {userRow.email}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={isTargetAdmin ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {userRow.role || "user"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {userRow.emailVerified ? (
                      <Badge variant="outline" className="text-xs">
                        Verified
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Unverified
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(userRow.createdAt)}
                  </TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        openGrantCreditsDialog({
                          targetType: "email",
                          targetValue: userRow.email,
                        })
                      }
                    >
                      Add credits
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!canImpersonate || Boolean(impersonatingUserId)}
                      onClick={() => void handleImpersonate(userRow)}
                      title={
                        isSelf
                          ? "You are already signed in as this account"
                          : isTargetAdmin
                            ? "Admin accounts cannot be impersonated"
                            : `Log in as ${userRow.email}`
                      }
                    >
                      {isRowImpersonating ? "Logging in…" : "Log in as"}
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
            {!isLoading && users.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-muted-foreground"
                >
                  {submittedSearch
                    ? "No users matched your search."
                    : "No users found."}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
        <span>
          Showing {users.length === 0 ? 0 : offset + 1}–
          {Math.min(offset + users.length, total)} of {total.toLocaleString()}{" "}
          user{total === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pageIndex === 0 || isFetching}
            onClick={() => setPageIndex((prev) => Math.max(0, prev - 1))}
          >
            Previous
          </Button>
          <span className="px-2 text-xs">
            Page {pageIndex + 1} of {totalPages}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pageIndex + 1 >= totalPages || isFetching}
            onClick={() => setPageIndex((prev) => prev + 1)}
          >
            Next
          </Button>
        </div>
      </div>

      <GrantCreditsDialog
        open={grantDialogOpen}
        onOpenChange={setGrantDialogOpen}
        initialTarget={grantInitialTarget}
      />
    </div>
  )
}
