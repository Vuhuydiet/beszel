import { Trans } from "@lingui/react/macro"
import { ChevronDownIcon } from "lucide-react"
import { useMemo } from "react"
import type { ContainerChartConfigs } from "@/components/charts/hooks"
import { Button } from "@/components/ui/button"
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useBrowserStorage } from "@/lib/utils"
import type { SystemChart } from "@/lib/system-charts"
import type { ChartData } from "@/types"
import ContainersTable from "../../containers-table/containers-table"
import { renderChartCards } from "./chart-order"
import { ContainerCpuChart } from "./charts/cpu-charts"
import { ContainerMemoryChart } from "./charts/memory-charts"
import { ContainerNetworkChart } from "./charts/network-charts"

type ContainerChartsProps = {
	chartData: ChartData
	grid: boolean
	dataEmpty: boolean
	isPodman: boolean
	configs: ContainerChartConfigs
	showChart: (chart: SystemChart) => boolean
	order: SystemChart[]
	hiddenContainers?: ReadonlySet<string>
}

function ContainerCharts({ configs, showChart, order, ...chartProps }: ContainerChartsProps) {
	return (
		<div className="grid xl:grid-cols-2 gap-4">
			{renderChartCards(
				[
					{
						chart: "containerCpu",
						content: showChart("containerCpu") && <ContainerCpuChart {...chartProps} cpuConfig={configs.cpu} />,
					},
					{
						chart: "containerMemory",
						content: showChart("containerMemory") && (
							<ContainerMemoryChart {...chartProps} memoryConfig={configs.memory} />
						),
					},
					{
						chart: "containerNetwork",
						content: showChart("containerNetwork") && (
							<ContainerNetworkChart {...chartProps} networkConfig={configs.network} />
						),
					},
				],
				order
			)}
		</div>
	)
}

export function ContainerPanel({
	systemId,
	chartLoading,
	supportsContainersTable,
	configs,
	showChart,
	...chartProps
}: Omit<ContainerChartsProps, "hiddenContainers"> & {
	systemId: string
	chartLoading: boolean
	supportsContainersTable: boolean
}) {
	const [hiddenNames, setHiddenNames] = useBrowserStorage<string[]>(`hidden-containers-${systemId}`, [])
	const hiddenContainers = useMemo(() => new Set(hiddenNames), [hiddenNames])
	const names = Object.keys(configs.cpu).sort((a, b) => a.localeCompare(b))
	const visibleCount = names.filter((name) => !hiddenContainers.has(name)).length

	if (!showChart("containerCpu") && !showChart("containerMemory") && !showChart("containerNetwork")) {
		return supportsContainersTable ? <ContainersTable systemId={systemId} /> : null
	}

	return (
		<>
			{supportsContainersTable && <ContainersTable systemId={systemId} />}
			{names.length > 0 && (
				<div>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="outline" className="gap-2">
								<Trans>All Containers</Trans>
								<span className="tabular-nums text-muted-foreground">
									{visibleCount}/{names.length}
								</span>
								<ChevronDownIcon aria-hidden="true" className="size-4 text-muted-foreground" />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent
							align="start"
							className="max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto"
						>
							<DropdownMenuItem disabled={hiddenNames.length === 0} onSelect={() => setHiddenNames([])}>
								<Trans>Show all</Trans>
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							{names.map((name) => (
								<DropdownMenuCheckboxItem
									key={name}
									checked={!hiddenContainers.has(name)}
									onCheckedChange={(checked) =>
										setHiddenNames((current) =>
											checked ? current.filter((item) => item !== name) : [...current, name]
										)
									}
									onSelect={(event) => event.preventDefault()}
								>
									{name}
								</DropdownMenuCheckboxItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			)}
			{visibleCount > 0 && (
				<ContainerCharts {...chartProps} configs={configs} showChart={showChart} hiddenContainers={hiddenContainers} />
			)}
			{!chartLoading && visibleCount === 0 && (
				<p className="px-1 py-2 text-sm text-muted-foreground">
					{names.length ? (
						<Trans>No containers selected for charts.</Trans>
					) : (
						<Trans>No container metrics in this time range.</Trans>
					)}
				</p>
			)}
		</>
	)
}
