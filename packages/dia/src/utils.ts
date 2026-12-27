import { Clipboard, environment, showToast, Toast } from "@raycast/api";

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
    primaryAction: {
      title: "Copy Error",
      async onAction(toast) {
        const content =
          error instanceof Error
            ? error?.stack || error?.message || String(error)
            : String(error);
        await Clipboard.copy(content);
        await toast.hide();
      },
    },
  });
}
