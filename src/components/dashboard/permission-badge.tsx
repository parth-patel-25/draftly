import { Badge } from "@/components/ui/badge"
import { PERMISSION_LABELS } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { DocumentRole } from "@/types"

export function PermissionBadge({
  role,
  className,
}: {
  role: DocumentRole
  className?: string
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 border-transparent px-2 py-0.5 text-[0.7rem] font-medium",
        role === "owner" && "bg-primary text-primary-foreground",
        role === "editor" && "bg-brand-soft text-foreground",
        role === "viewer" && "border-border bg-background text-muted-foreground",
        className
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          role === "owner" ? "bg-primary-foreground" : role === "editor" ? "bg-brand" : "bg-muted-foreground/60"
        )}
      />
      {PERMISSION_LABELS[role]}
    </Badge>
  )
}
