import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/useI18n";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MuteButtonProps {
  muted: boolean;
  onToggle: () => void;
  size?: "sm" | "md";
  className?: string;
}

export function MuteButton({ muted, onToggle, size = "md", className }: MuteButtonProps) {
  const { t } = useI18n();
  const label = muted ? t("Unmute") : t("Mute");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size={size === "sm" ? "icon-sm" : "icon"}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          aria-label={label}
          className={cn(
            "shrink-0 text-muted-foreground hover:text-foreground",
            muted &&
              "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
            className,
          )}
        >
          {muted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
