import { Skeleton } from "@/components/ui/skeleton"

export default function DashboardLoading() {
  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="hidden w-[17.5rem] shrink-0 border-r border-sidebar-border bg-sidebar p-5 lg:block">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="mt-8 h-10 w-full rounded-xl" />
        <div className="mt-8 flex flex-col gap-2">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
      </aside>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 pt-7 pb-16 sm:px-8 lg:px-12 lg:pt-10">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-9 w-full max-w-sm rounded-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-lg" />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <Skeleton className="h-60 w-full rounded-2xl" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </main>
    </div>
  )
}
