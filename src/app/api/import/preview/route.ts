import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireMemberApi } from "@/lib/member-session";
import { contactInputSchema } from "@/lib/validation";
import { analyzeImportDuplicates, validateImportCompanies } from "@/lib/import-export/analysis";
import { apiError, readJsonLimited, toApiError } from "@/lib/http";

const MAX_IMPORT_BODY_BYTES = 12_000_000;
const schema = z.object({ rows: z.array(z.unknown()).min(1).max(500) });

export async function POST(request: NextRequest) {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMPORT_BODY_BYTES) return apiError("Import payload is too large.", 413);
  try {
    const payload = schema.parse(await readJsonLimited(request, MAX_IMPORT_BODY_BYTES));
    const parsed = payload.rows.map((row, index) => ({ index: index + 1, result: contactInputSchema.safeParse(row) }));
    const invalidRows = parsed.filter(({ result }) => !result.success).map(({ index, result }) => ({ row: index, errors: result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) }));
    const parsedValid = parsed.flatMap(({ index, result }) => result.success ? [{ row: index, data: result.data }] : []);
    const ownership = await validateImportCompanies(access.member.id, parsedValid);
    invalidRows.push(...ownership.invalidRows);
    const valid = ownership.validRows;
    const analysis = valid.length ? await analyzeImportDuplicates(access.member.id, valid) : { duplicates: [], duplicateRows: new Set<number>() };
    return NextResponse.json({ validCount: valid.length, invalidRows, duplicates: analysis.duplicates });
  } catch (error) {
    return toApiError(error);
  }
}
