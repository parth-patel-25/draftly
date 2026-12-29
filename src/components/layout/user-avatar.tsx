import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "?"
  const first = parts[0]?.[0] ?? ""
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : ""
  return `${first}${last}`.toUpperCase()
}

interface UserAvatarProps {
  name: string
  src?: string | null
  className?: string
  size?: "sm" | "default" | "lg"
}

export function UserAvatar({ name, src, className, size = "default" }: UserAvatarProps) {
  return (
    <Avatar size={size} className={cn("ring-1 ring-border/70", className)}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className="bg-brand-soft font-medium text-foreground">
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  )
}
