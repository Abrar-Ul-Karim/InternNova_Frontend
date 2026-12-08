import ApplicationsClient from "./ApplicationsClient";

type PageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function ApplicationsPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Number(params.limit) || 5);

  const search = params.search || '';
  const status = params.status || 'All';
  const internshipId = params.internshipId || '';

  return (
    <ApplicationsClient
      page={page}
      limit={limit}
      search={search}
      status={status}
      internshipId={internshipId}
    />
  );
}

