import {
  Action,
  ActionPanel,
  Color,
  Icon,
  launchCommand,
  LaunchType,
  Widget,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { useEffect } from "react";
import { listServices, statusSubtitle } from "../kerio";

interface StatusSnapshot {
  status: string;
  profile?: string;
  checkedAt: string;
}

function statusGauge(status: string): {
  icon: Icon;
  color: Color;
  fraction?: number;
} {
  switch (status) {
    case "Connected":
      return {
        icon: Icon.CheckCircle,
        color: Color.Green,

        fraction: 1,
      };
    case "Connecting":
    case "Disconnecting":
    case "Checking certificate":
      return { icon: Icon.Clock, color: Color.Yellow, fraction: 1 };
    case "Disconnected":
      return {
        icon: Icon.CircleDisabled,
        color: Color.SecondaryText,
      };
    default:
      return { icon: Icon.ExclamationMark, color: Color.Red };
  }
}

async function readStatus(): Promise<StatusSnapshot> {
  const services = await listServices();
  return {
    status: await statusSubtitle(services),
    profile: services.length === 1 ? services[0].name : undefined,
    checkedAt: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default function VpnStatusWidget() {
  const { data, isLoading, error, revalidate } = useCachedPromise(
    readStatus,
    [],
  );

  // The card keeps running while it is visible, so poll live; the manifest
  // `interval` covers refreshes while Raycast is hidden.
  useEffect(() => {
    const timer = setInterval(() => void revalidate(), 30_000);
    return () => clearInterval(timer);
  }, [revalidate]);

  return (
    <Widget.Gauges
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action
            title="Toggle Kerio VPN"
            icon={Icon.Switch}
            onAction={() =>
              launchCommand({
                name: "toggle-connection",
                type: LaunchType.UserInitiated,
              })
            }
          />
          <Action
            title="Refresh Status"
            icon={Icon.ArrowClockwise}
            onAction={revalidate}
          />
          <Action
            title="Run Kerio Diagnose"
            icon={Icon.MagnifyingGlass}
            onAction={() =>
              launchCommand({
                name: "diagnose",
                type: LaunchType.UserInitiated,
              })
            }
          />
        </ActionPanel>
      }
    >
      <Widget.EmptyState
        title="Status unavailable"
        subtitle="Check Kerio VPN in Raycast and refresh"
      />
      {data &&
        (() => {
          const gauge = statusGauge(data.status);
          return (
            <Widget.Gauges.Item
              id="kerio-vpn"
              title="Kerio VPN"
              icon={{ source: gauge.icon, tintColor: gauge.color }}
              color={gauge.color}
              value={data.status}
              subtitle={data.profile}
              isStale={!!error}
              tooltip={`Checked at ${data.checkedAt}`}
            />
          );
        })()}
    </Widget.Gauges>
  );
}
