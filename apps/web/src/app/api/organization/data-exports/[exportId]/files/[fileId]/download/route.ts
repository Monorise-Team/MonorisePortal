import { isId } from "@/lib/ids";
import { SETTINGS_DATA_EXPORT_PATH } from "@/lib/settings";
import { InvalidForm, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/**
 * Pobranie pliku eksportu (ADR-0120). Core zapisuje je w dzienniku i wydaje adres ważny 5 minut, dlatego to POST
 * z ochroną CSRF, a adres trafia tylko do przekierowania i nie zostaje w kodzie strony.
 */
export const POST = async (request: Request, { params }: { params: Promise<{ exportId: string; fileId: string }> }) => {
  const { exportId, fileId } = await params;
  return formAction(SETTINGS_DATA_EXPORT_PATH, async ({ core }) => {
    if (!isId(exportId) || !isId(fileId)) throw new InvalidForm("fileId");
    const download = await core.createDataExportDownload({ path: { exportId, fileId } });
    return { external: download.url };
  })(request);
};
