import { t } from "@/lib/i18n";
import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn, clamp } from "@/lib/utils";

interface VolumeSliderProps
  extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  muted?: boolean;
  trackClassName?: string;
  onValueCommit?: (value: number[]) => void;
  /** Live audio peak level (0..1) drawn as a bouncing overlay on the track. */
  peak?: number;
  /** Volume delta applied per mouse wheel tick. */
  wheelStep?: number;
}

const VolumeSlider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  VolumeSliderProps
>(
  (
    {
      className,
      muted,
      trackClassName,
      onPointerDown,
      onValueChange,
      onValueCommit,
      value,
      defaultValue,
      min = 0,
      max = 100,
      step = 1,
      disabled,
      peak,
      wheelStep = 5,
      ...props
    },
    ref,
  ) => {
    const rootRef = React.useRef<HTMLSpanElement | null>(null);

    // Keep the latest props available to the native (non-passive) wheel handler.
    const latest = React.useRef({
      value,
      min,
      max,
      step,
      wheelStep,
      disabled,
      onValueChange,
    });
    latest.current = {
      value,
      min,
      max,
      step,
      wheelStep,
      disabled,
      onValueChange,
    };

    const setRef = React.useCallback(
      (node: HTMLSpanElement | null) => {
        rootRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) {
          (ref as unknown as { current: HTMLSpanElement | null }).current = node;
        }
      },
      [ref],
    );

    React.useEffect(() => {
      const el = rootRef.current;
      if (!el) return;
      const onWheel = (e: WheelEvent) => {
        const cfg = latest.current;
        if (cfg.disabled) return;
        // Adjust the volume instead of scrolling the surrounding list.
        e.preventDefault();
        e.stopPropagation();
        const current = cfg.value?.[0] ?? 0;
        const dir = e.deltaY < 0 ? 1 : -1;
        const delta = cfg.wheelStep ?? cfg.step ?? 1;
        const next = clamp(
          current + dir * delta,
          cfg.min ?? 0,
          cfg.max ?? 100,
        );
        if (next === current) return;
        // Write through immediately so rapid wheel ticks compound smoothly.
        latest.current = { ...cfg, value: [next] };
        cfg.onValueChange?.([next]);
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      return () => el.removeEventListener("wheel", onWheel);
    }, []);

    const peakLevel =
      typeof peak === "number" && Number.isFinite(peak)
        ? clamp(peak, 0, 1)
        : 0;
    const playing = peakLevel > 0.004 && !muted;

    return (
      <SliderPrimitive.Root
        ref={setRef}
        className={cn("vol-slider relative", className)}
        data-muted={muted ? "" : undefined}
        data-playing={playing ? "" : undefined}
        value={value}
        defaultValue={defaultValue}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setAttribute("data-dragging", "");
          onPointerDown?.(e);
        }}
        onPointerUp={(e) => {
          (e.currentTarget as HTMLElement).removeAttribute("data-dragging");
        }}
        onPointerCancel={(e) => {
          (e.currentTarget as HTMLElement).removeAttribute("data-dragging");
        }}
        {...props}
      >
        <SliderPrimitive.Track
          className={cn("vol-slider-track", trackClassName)}
        >
          <SliderPrimitive.Range className="vol-slider-range" />
          {typeof peak === "number" && (
            <span
              className="vol-slider-peak"
              style={{ width: `${(peakLevel * 100).toFixed(1)}%` }}
            />
          )}
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          className="vol-slider-thumb"
          aria-label={t("Volume")}
        />
      </SliderPrimitive.Root>
    );
  },
);
VolumeSlider.displayName = "VolumeSlider";

export { VolumeSlider };
