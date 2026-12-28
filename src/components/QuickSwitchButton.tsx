import { useI18n } from "@/lib/useI18n";
import {
  useEffect,
  useMemo,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { ArrowLeftRight } from "lucide-react";
import { useStore } from "@/lib/store";
import type { QuickSwitchDevices } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MenuSelect, type MenuOption } from "@/components/controls";
import { MiniTooltip } from "@/components/MiniTooltip";

function DeviceSlot({
  badge,
  label,
  value,
  options,
  placeholder,
  onSelect,
}: {
  badge: string;
  label: string;
  value: string | null;
  options: MenuOption[];
  placeholder: string;
  onSelect: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-primary/15 text-[10px] font-bold text-primary">
          {badge}
        </span>
        <span>{label}</span>
      </div>
      <MenuSelect
        value={value ?? ""}
        options={options}
        onSelect={onSelect}
        placeholder={options.length === 0 ? t("No active output devices found") : placeholder}
        disabled={options.length === 0}
        align="start"
        className="h-8 w-full"
      />
    </div>
  );
}

function QuickSwitchDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: QuickSwitchDevices;
}) {
  const { t } = useI18n();
  const devices = useStore((s) => s.devices);
  const saveQuickSwitch = useStore((s) => s.saveQuickSwitch);
  const activeDevices = useMemo(
    () => devices.filter((d) => d.state === "active"),
    [devices],
  );
  const [deviceA, setDeviceA] = useState<string | null>(null);
  const [deviceB, setDeviceB] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const activeIds = new Set(activeDevices.map((d) => d.id));
    setDeviceA(
      initial.device_a && activeIds.has(initial.device_a)
        ? initial.device_a
        : null,
    );
    setDeviceB(
      initial.device_b && activeIds.has(initial.device_b)
        ? initial.device_b
        : null,
    );
  }, [open, initial.device_a, initial.device_b, activeDevices]);

  const options: MenuOption[] = activeDevices.map((d) => ({
    value: d.id,
    label: d.name,
    hint: d.description,
  }));

  const pickA = (id: string) => {
    if (id === deviceB) setDeviceB(deviceA);
    setDeviceA(id);
  };
  const pickB = (id: string) => {
    if (id === deviceA) setDeviceA(deviceB);
    setDeviceB(id);
  };
  const invalid = !deviceA || !deviceB || deviceA === deviceB;

  const save = async () => {
    if (invalid) return;
    await saveQuickSwitch({ device_a: deviceA, device_b: deviceB });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[336px] max-w-[calc(100vw-24px)] rounded-xl p-4">
        <DialogTitle className="pr-6 text-[14px]">
          {t("Quick switch devices")}
        </DialogTitle>
        <DialogDescription className="mt-1 text-[11.5px] leading-snug">
          {t("Choose the two output devices to toggle between with left-click.")}
        </DialogDescription>
        <div className="mt-4 space-y-3">
          <DeviceSlot
            badge="A"
            label={t("Device A")}
            value={deviceA}
            options={options}
            placeholder={t("Select a device")}
            onSelect={pickA}
          />
          <DeviceSlot
            badge="B"
            label={t("Device B")}
            value={deviceB}
            options={options}
            placeholder={t("Select a device")}
            onSelect={pickB}
          />
        </div>
        {activeDevices.length < 2 && (
          <div className="mt-3 rounded-md border border-border/70 bg-elevated/60 px-2.5 py-2 text-[11px] leading-snug text-muted-foreground">
            {t("At least two active output devices are required.")}
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            {t("Cancel")}
          </Button>
          <Button size="sm" disabled={invalid} onClick={() => void save()}>
            {t("Save")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function QuickSwitchButton() {
  const { t, tf } = useI18n();
  const devices = useStore((s) => s.devices);
  const defaultDeviceId = useStore((s) => s.defaultDeviceId);
  const quickSwitch = useStore((s) => s.quickSwitch);
  const setDefaultDevice = useStore((s) => s.setDefaultDevice);
  const [open, setOpen] = useState(false);

  const deviceName = (id: string | null | undefined) => {
    if (!id) return t("Not set");
    const device = devices.find((d) => d.id === id);
    return device ? device.name : t("Device unavailable");
  };
  const isActive = (id: string | null | undefined) =>
    !!id && devices.some((d) => d.id === id && d.state === "active");

  const hasPair = !!quickSwitch.device_a && !!quickSwitch.device_b;
  const pairReady = hasPair && isActive(quickSwitch.device_a) && isActive(quickSwitch.device_b);
  const targetId = !pairReady
    ? null
    : defaultDeviceId === quickSwitch.device_a
      ? quickSwitch.device_b
      : defaultDeviceId === quickSwitch.device_b
        ? quickSwitch.device_a
        : quickSwitch.device_a;

  const handleClick = () => {
    if (!pairReady || !targetId) {
      setOpen(true);
      return;
    }
    setDefaultDevice(targetId);
  };

  const handleContextMenu = (e: ReactMouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };

  const pairLabel = tf(t("Quick switch output: {a} / {b}"), {
    a: deviceName(quickSwitch.device_a),
    b: deviceName(quickSwitch.device_b),
  });

  return (
    <>
      <MiniTooltip
        label={pairReady && targetId ? pairLabel : t("Quick switch output")}
        hint={
          pairReady && targetId
            ? tf(t("Left-click to switch to {name}, right-click to edit"), {
                name: deviceName(targetId),
              })
            : t("Click to choose two output devices, right-click to edit")
        }
      >
        <button
          type="button"
          aria-label={t("Quick switch output")}
          onClick={handleClick}
          onContextMenu={handleContextMenu}
          className="mini-btn mini-btn-swap"
        >
          <ArrowLeftRight />
        </button>
      </MiniTooltip>
      <QuickSwitchDialog open={open} onOpenChange={setOpen} initial={quickSwitch} />
    </>
  );
}
