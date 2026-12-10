import { RequestListBoard } from "../components/RequestListBoard";
import { useUsersQuery } from "../hooks/useAdmin";

export function AdminRequestsPage() {
  const adminsQuery = useUsersQuery({ role: "admin", is_active: true, limit: 100 });

  return (
    <RequestListBoard
      title="All Requests"
      subtitle="Triage, filter, and assign support requests across all users."
      admins={adminsQuery.data?.items ?? []}
      showAssigneeFilter
    />
  );
}
