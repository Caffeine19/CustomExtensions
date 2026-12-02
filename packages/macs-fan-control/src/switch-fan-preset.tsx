import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  Toast,
  showToast,
} from "@raycast/api";
import { usePromise } from "@raycast/utils";
import {
  applyPreset,
  loadPresets,
  type FanPreset,
} from "./utils/macs-fan-control";

export default function SwitchFanPreset() {
  const { data, isLoading, revalidate } = usePromise(loadPresets);
  const active = data?.active;
  const presets = data?.presets ?? [];

  // An active preset that is not among the stored presets (e.g. "Unsaved") still gets a row, first.
  const items =
    active && !presets.some((preset) => preset.value === active.value)
      ? [active, ...presets]
      : presets;

  async function handleApply(preset: FanPreset) {
    const toast = await showToast({
      style: Toast.Style.Animated,
      title: `Switching to ${preset.name}...`,
    });

    try {
      await applyPreset(preset.value);
      await revalidate();
      toast.style = Toast.Style.Success;
      toast.title = `Switched to ${preset.name}`;
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = "Couldn't switch preset";
      toast.message = error instanceof Error ? error.message : undefined;
    }
  }

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search fan presets...">
      <List.Section title="Presets" subtitle={`${items.length} available`}>
        {items.map((preset) => (
          <List.Item
            key={preset.value}
            icon={{
              source: preset.icon,
              tintColor:
                preset.value === active?.value
                  ? Color.Blue
                  : Color.SecondaryText,
            }}
            title={preset.name}
            accessories={preset.detail ? [{ text: preset.detail }] : undefined}
            actions={
              <ActionPanel>
                <Action
                  title="Apply Preset"
                  icon={Icon.Check}
                  onAction={() => handleApply(preset)}
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}
