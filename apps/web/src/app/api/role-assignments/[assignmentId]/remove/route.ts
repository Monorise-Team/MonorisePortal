import { roleAssignmentReturnPath } from "@/lib/roles";
import { formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/**
 * Odebranie roli (formularz HTML nie wysyła DELETE, więc POST). Działa też dla przypisań produktu w zakresie
 * `RESOURCE`, np. gościa projektu KivoTasks (ADR-0109); Core sprawdza, czy pytający może je odebrać.
 */
export const POST = async (request: Request, { params }: { params: Promise<{ assignmentId: string }> }) => {
  const { assignmentId } = await params;
  const back = roleAssignmentReturnPath(await request.clone().formData());
  return formAction(back, async ({ core }) => {
    await core.deleteRoleAssignment({ path: { assignmentId } });
    return { ok: "role-unassigned" };
  })(request);
};
