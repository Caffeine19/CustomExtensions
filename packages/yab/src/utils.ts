import { environment, showToast, Toast } from "@raycast/api";
import { Space } from "./types";

export function getSpaceTitle(space: Space) {
  return space.title || "Untitled";
}

export async function showFailureToast(
  error: unknown,
  options?: Omit<Toast.Options, "style">,
) {
  if (!error) {
    return;
  }

  if (environment.launchType === "background") {
    return;
  }

  await showToast({
    style: Toast.Style.Failure,
    title: options?.title ?? "Something went wrong",
    message:
      options?.message ??
      (error instanceof Error ? error.message : String(error)),
  });
}
