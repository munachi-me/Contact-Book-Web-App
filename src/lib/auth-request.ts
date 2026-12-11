import "server-only";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import { getAppOrigin } from "@/lib/server-config";

export function isTrustedAuthRequest(request: Request) {
  try {
    return isAllowedRequestOrigin(request.headers.get("origin"), request, [getAppOrigin()]);
  } catch {
    return false;
  }
}
