import { useMemo } from "react";

import {
  Action,
  ActionPanel,
  Color,
  Detail,
  Icon,
  List,
  useNavigation,
} from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { Effect } from "effect";

import {
  queryAllBatteries,
  type BatteryFailure,
  type BatteryReading,
  type BatteryReport,
} from "./service/batteryService";
import type { BatteryError } from "./types/errors";
import type { HidDeviceInfo } from "./types/hid";
import {
  batteryColor,
  formatInterface,
  formatTime,
  formatVidPid,
  isStale,
  prepareViewData,
  titleOf,
  toHex4,
} from "./utils/batteryView";
import { formatHexDump } from "./utils/hex";

/** 将结构化错误转为用户可读信息 */
const describeError = (error: BatteryError): string => {
  switch (error._tag) {
    case "NativeToolMissingError":
      return error.message;
    case "HidTransportError":
      return error.ioReturn
        ? `${error.message} (${error.ioReturn})`
        : error.message;
    case "HidProtocolError":
      return error.message;
  }
};

/** 拉取电量报告；Effect 失败统一转为异常，交给 usePromise 的错误态 */
const fetchBatteryReport = async (): Promise<BatteryReport> => {
  const result = await Effect.runPromise(Effect.either(queryAllBatteries()));
  return result._tag === "Right"
    ? result.right
    : Promise.reject(new Error(describeError(result.left)));
};

/** 电量读数详情视图 */
function ReadingDetail({
  reading,
  onRefresh,
}: {
  reading: BatteryReading;
  onRefresh: () => void;
}) {
  const { device, protocol } = reading;
  return (
    <Detail
      navigationTitle={titleOf(device)}
      markdown={[
        "## Raw reply",
        "",
        "```",
        formatHexDump(reading.rawReply),
        "```",
      ].join("\n")}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label
            title="Battery"
            text={`${reading.batteryLevel}%${reading.isCharging ? " (Charging)" : ""}`}
          />
          <Detail.Metadata.Label title="Protocol" text={protocol.id} />
          <Detail.Metadata.Label title="VID:PID" text={formatVidPid(device)} />
          <Detail.Metadata.Label
            title="Interface"
            text={formatInterface(device)}
          />
          <Detail.Metadata.Label
            title="Usage Page / Usage"
            text={`${toHex4(protocol.usagePage)} / ${toHex4(protocol.usage)}`}
          />
          <Detail.Metadata.Label title="Transport" text={device.transport} />
          <Detail.Metadata.Label
            title="Read at"
            text={formatTime(reading.readAt)}
          />
          <Detail.Metadata.Link
            title="Source"
            text={protocol.source}
            target={protocol.source}
          />
          {protocol.notes && (
            <Detail.Metadata.Label title="Notes" text={protocol.notes} />
          )}
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label title="Request" text={protocol.request} />
          <Detail.Metadata.Label
            title="Reply prefix"
            text={protocol.replyPrefix}
          />
          <Detail.Metadata.Label
            title="Battery offset"
            text={String(protocol.batteryOffset)}
          />
          {protocol.chargingBit !== undefined && (
            <Detail.Metadata.Label
              title="Charging bit"
              text={`0x${protocol.chargingBit.toString(16)}`}
            />
          )}
          <Detail.Metadata.Label
            title="Report encoding"
            text={protocol.reportEncoding}
          />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action.CopyToClipboard
            title="Copy Battery Level"
            content={`${reading.batteryLevel}%`}
          />
          <Action.CopyToClipboard
            title="Copy Raw Reply"
            content={reading.rawReply}
          />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            onAction={onRefresh}
          />
          <Action.OpenInBrowser
            title="Open Protocol Source"
            url={protocol.source}
          />
        </ActionPanel>
      }
    />
  );
}

/** 查询失败详情视图 */
function FailureDetail({
  failure,
  onRefresh,
}: {
  failure: BatteryFailure;
  onRefresh: () => void;
}) {
  const { device, protocol, error } = failure;
  return (
    <Detail
      navigationTitle={titleOf(device)}
      markdown={[
        "If opening the interface fails (e.g. 0xE00002C5 / 0xE00002E2),",
        "it is usually a permission or sandbox restriction; try running hid-query directly in a terminal first.",
      ].join("\n")}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="Protocol" text={protocol.id} />
          <Detail.Metadata.Label title="VID:PID" text={formatVidPid(device)} />
          <Detail.Metadata.Label
            title="Interface"
            text={formatInterface(device)}
          />
          <Detail.Metadata.Label title="Transport" text={device.transport} />
          <Detail.Metadata.Label title="Error" text={error._tag} />
          <Detail.Metadata.Label title="Message" text={error.message} />
          {"ioReturn" in error && error.ioReturn ? (
            <Detail.Metadata.Label title="IOKit return" text={error.ioReturn} />
          ) : null}
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action.CopyToClipboard
            title="Copy Error Message"
            content={describeError(error)}
          />
          <Action.CopyToClipboard
            title="Copy VID:PID"
            content={formatVidPid(device)}
          />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            onAction={onRefresh}
          />
        </ActionPanel>
      }
    />
  );
}

/** 其他 HID 设备详情视图 */
function DeviceDetail({
  device,
  onRefresh,
}: {
  device: HidDeviceInfo;
  onRefresh: () => void;
}) {
  return (
    <Detail
      navigationTitle={titleOf(device)}
      markdown={[
        "This device is not yet covered by the protocol table, so its battery level cannot be read.",
        "",
        "Add a protocol definition in `src/constants/devices.ts`.",
      ].join("\n")}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="VID:PID" text={formatVidPid(device)} />
          <Detail.Metadata.Label
            title="Interface"
            text={formatInterface(device)}
          />
          <Detail.Metadata.Label
            title="Usage Page / Usage"
            text={`${toHex4(device.usagePage)} / ${toHex4(device.usage)}`}
          />
          <Detail.Metadata.Label title="Transport" text={device.transport} />
          <Detail.Metadata.Label
            title="Manufacturer"
            text={device.manufacturer}
          />
          <Detail.Metadata.Label title="Serial" text={device.serialNumber} />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action.CopyToClipboard
            title="Copy VID:PID"
            content={formatVidPid(device)}
          />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            onAction={onRefresh}
          />
        </ActionPanel>
      }
    />
  );
}

interface ItemActionsProps {
  onRefresh: () => void;
}

/** 电量读数条目 */
function ReadingItem({
  reading,
  onRefresh,
}: ItemActionsProps & { reading: BatteryReading }) {
  const { push } = useNavigation();
  return (
    <List.Item
      icon={{
        source: reading.isCharging ? Icon.BatteryCharging : Icon.Battery,
        tintColor: batteryColor(reading.batteryLevel),
      }}
      title={titleOf(reading.device)}
      subtitle={`${reading.protocol.name} · ${formatVidPid(reading.device)}`}
      accessories={[
        ...(isStale(reading)
          ? [
              {
                icon: Icon.ExclamationMark,
                tooltip: "Stale reading, try refresh",
              },
            ]
          : []),
        {
          tag: {
            value: `${reading.batteryLevel}%`,
            color: batteryColor(reading.batteryLevel),
          },
          tooltip: reading.isCharging ? "Battery (charging)" : "Battery",
        },
      ]}
      actions={
        <ActionPanel>
          <Action
            title="Show Detail"
            icon={Icon.Eye}
            onAction={() =>
              push(<ReadingDetail reading={reading} onRefresh={onRefresh} />)
            }
          />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            onAction={onRefresh}
          />
          <Action.CopyToClipboard
            title="Copy Battery Level"
            content={`${reading.batteryLevel}%`}
          />
          <Action.CopyToClipboard
            title="Copy Raw Reply"
            content={reading.rawReply}
          />
          <Action.OpenInBrowser
            title="Open Protocol Source"
            url={reading.protocol.source}
          />
        </ActionPanel>
      }
    />
  );
}

/** 查询失败条目 */
function FailureItem({
  failure,
  onRefresh,
}: ItemActionsProps & { failure: BatteryFailure }) {
  const { push } = useNavigation();
  return (
    <List.Item
      icon={{ source: Icon.Warning, tintColor: Color.Red }}
      title={titleOf(failure.device)}
      subtitle={`${failure.protocol.name} · ${formatVidPid(failure.device)} · ${describeError(failure.error)}`}
      actions={
        <ActionPanel>
          <Action
            title="Show Detail"
            icon={Icon.Eye}
            onAction={() =>
              push(<FailureDetail failure={failure} onRefresh={onRefresh} />)
            }
          />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            onAction={onRefresh}
          />
          <Action.CopyToClipboard
            title="Copy Error Message"
            content={describeError(failure.error)}
          />
          <Action.CopyToClipboard
            title="Copy VID:PID"
            content={formatVidPid(failure.device)}
          />
        </ActionPanel>
      }
    />
  );
}

/** 其他 HID 设备条目 */
function DeviceItem({
  device,
  onRefresh,
}: ItemActionsProps & { device: HidDeviceInfo }) {
  const { push } = useNavigation();
  return (
    <List.Item
      icon={Icon.ComputerChip}
      title={titleOf(device)}
      subtitle={`${formatVidPid(device)} · ${device.transport}`}
      accessories={[
        {
          text: `interface ${formatInterface(device)}`,
          tooltip: "USB interface",
        },
      ]}
      actions={
        <ActionPanel>
          <Action
            title="Show Detail"
            icon={Icon.Eye}
            onAction={() =>
              push(<DeviceDetail device={device} onRefresh={onRefresh} />)
            }
          />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            onAction={onRefresh}
          />
          <Action.CopyToClipboard
            title="Copy VID:PID"
            content={formatVidPid(device)}
          />
        </ActionPanel>
      }
    />
  );
}

export default function Command() {
  const { data, isLoading, error, revalidate } = usePromise(fetchBatteryReport);
  const view = useMemo(
    () => (data ? prepareViewData(data) : undefined),
    [data],
  );

  const itemActions: ItemActionsProps = {
    onRefresh: () => {
      revalidate();
    },
  };

  const isEmpty =
    view !== undefined &&
    view.readings.length === 0 &&
    view.failures.length === 0 &&
    view.others.length === 0;

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search devices">
      {error ? (
        <List.EmptyView
          icon={{ source: Icon.Warning, tintColor: Color.Red }}
          title="Failed to read devices"
          description={error instanceof Error ? error.message : String(error)}
        />
      ) : isEmpty ? (
        <List.EmptyView
          icon={Icon.ComputerChip}
          title="No HID devices found"
          description="Connect a 2.4 GHz receiver or USB / Bluetooth peripheral, then refresh"
        />
      ) : (
        <>
          <List.Section title={`Battery (${view?.readings.length ?? 0})`}>
            {view?.readings.map((reading) => (
              <ReadingItem
                key={`${reading.device.locationId}-${reading.device.usage}`}
                reading={reading}
                {...itemActions}
              />
            ))}
          </List.Section>

          {view !== undefined && view.failures.length > 0 && (
            <List.Section title={`Query Failures (${view.failures.length})`}>
              {view.failures.map((failure) => (
                <FailureItem
                  key={`${failure.device.locationId}-${failure.device.usage}`}
                  failure={failure}
                  {...itemActions}
                />
              ))}
            </List.Section>
          )}

          {view !== undefined && view.others.length > 0 && (
            <List.Section title={`Other HID Devices (${view.others.length})`}>
              {view.others.map((device) => (
                <DeviceItem
                  key={`${device.vendorId}-${device.productId}-${device.locationId}`}
                  device={device}
                  {...itemActions}
                />
              ))}
            </List.Section>
          )}
        </>
      )}
    </List>
  );
}
