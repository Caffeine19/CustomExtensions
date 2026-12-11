import { useEffect } from "react";

import {
  Action,
  ActionPanel,
  Icon,
  LaunchType,
  Toast,
  Widget,
  closeMainWindow,
  launchCommand,
  showToast,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";

import { Effect, Result } from "effect";
import { fork, sort } from "radash";

import { PENDING_BADGE, STATUS_CONFIG } from "../constants/sessionStatus";
import { loadAllSessions, openSessionViaUriHandler } from "../services/sessions/sessionService";
import { AnySession, ChatStatus } from "../types/sessions/session";
import "../utils/dayjsSetup";
import {
  sessionChatStatus,
  sessionHasPendingEdits,
  sessionLastActivity,
  sessionRowKey,
  sessionTitle,
  sessionWorkspaceName,
} from "../utils/sessionDisplay";

const ACTIVE_STATUSES: ChatStatus[] = ["in-progress", "needs-input", "failed"];

function isActive(session: AnySession): boolean {
  return ACTIVE_STATUSES.includes(sessionChatStatus(session));
}

async function openSession(session: AnySession): Promise<void> {
  await closeMainWindow();
  const result = await Effect.runPromise(Effect.result(openSessionViaUriHandler(session)));
  if (Result.isFailure(result)) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to open session",
      message: String(result.failure),
    });
  }
}

export default function ActiveSessionsWidget() {
  // The shared useAllSessions hook toasts on failure, which widgets can't do
  // during a run, so this loads sessions directly and shows errors on the card.
  const { data, isLoading, error, revalidate } = useCachedPromise(async (): Promise<AnySession[]> => {
    const result = await Effect.runPromise(Effect.result(loadAllSessions()));
    if (Result.isFailure(result)) throw result.failure;
    return result.success.sessions;
  }, []);

  // Poll while the card is visible; the manifest `interval` covers hidden refreshes.
  useEffect(() => {
    const timer = setInterval(() => void revalidate(), 30_000);
    return () => clearInterval(timer);
  }, [revalidate]);

  const nonEmpty = data?.filter((session) => sessionChatStatus(session) !== "empty") ?? [];
  // Same ordering as List Chat Sessions: needs-input pinned first, then newest first.
  const [waitingSessions, otherSessions] = fork(nonEmpty, (s) => sessionChatStatus(s) === "needs-input");
  const sessions = [...waitingSessions, ...sort(otherSessions, (s) => sessionLastActivity(s).valueOf(), true)].slice(
    0,
    12,
  );

  return (
    <Widget.List
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action
            title="Open Full List"
            icon={Icon.ArrowsExpand}
            onAction={() => launchCommand({ name: "listChatSessions", type: LaunchType.UserInitiated })}
          />
          <Action title="Refresh" icon={Icon.RotateClockwise} onAction={revalidate} />
        </ActionPanel>
      }
    >
      <Widget.EmptyState
        title={error ? "Couldn't load sessions" : "No sessions yet"}
        subtitle={error ? "Refresh to try again" : "Start a chat in VS Code Copilot"}
      />
      {sessions.map((session) => {
        const statusCfg = STATUS_CONFIG[sessionChatStatus(session)];
        const showPending = sessionHasPendingEdits(session) && !isActive(session);
        const badge = showPending ? PENDING_BADGE : statusCfg;
        return (
          <Widget.List.Item
            key={sessionRowKey(session)}
            id={sessionRowKey(session)}
            title={`(${sessionWorkspaceName(session)}) ${sessionTitle(session)}`}
            icon={{ source: badge.icon, tintColor: badge.color }}
            subtitle={statusCfg.label}
            accessories={[
              {
                text: sessionLastActivity(session).fromNow(),
              },
            ]}
            actions={
              <ActionPanel>
                <Action title="Open Session" icon={Icon.ArrowsExpand} onAction={() => openSession(session)} />
              </ActionPanel>
            }
          />
        );
      })}
    </Widget.List>
  );
}
