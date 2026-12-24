import { t } from "@lingui/core/macro"
import AreaChartDefault from "@/components/charts/area-chart"
import { useContainerDataPoints } from "@/components/charts/hooks"
import { decimalString, toFixedFloat } from "@/lib/utils"
import type { ChartConfig } from "@/components/ui/chart"
import type { ChartData } from "@/types"
import CpuCoresSheet from "../cpu-sheet"
import { ChartCard, FilterBar, SelectAvgMax } from "../chart-card"
import { dockerOrPodman } from "../chart-data"

export function CpuChart({
	chartData,
	grid,
	dataEmpty,
	showMax,
	isLongerChart,
	maxValues,
}: {
	chartData: ChartData
	grid: boolean
	dataEmpty: boolean
	showMax: boolean
	isLongerChart: boolean
	maxValues: boolean
}) {
	const maxValSelect = isLongerChart ? <SelectAvgMax max={maxValues} /> : null

	return (
		<ChartCard
			empty={dataEmpty}
			grid={grid}
			title={t`CPU Usage`}
			description={t`Average system-wide CPU utilization`}
			cornerEl={
				<div className="flex gap-2">
					{maxValSelect}
					<CpuCoresSheet chartData={chartData} dataEmpty={dataEmpty} grid={grid} maxValues={maxValues} />
				</div>
			}
		>
			<AreaChartDefault
				chartData={chartData}
				maxToggled={showMax}
				dataPoints={[
					{
						label: t`CPU Usage`,
						dataKey: ({ stats }) => (showMax ? stats?.cpum : stats?.cpu),
						color: 1,
						opacity: 0.4,
					},
				]}
				tickFormatter={(val) => `${toFixedFloat(val, 2)}%`}
				contentFormatter={({ value }) => `${decimalString(value)}%`}
			/>
		</ChartCard>
	)
}

export function CpuPowerChart({
	chartData,
	grid,
	dataEmpty,
}: {
	chartData: ChartData
	grid: boolean
	dataEmpty: boolean
}) {
	return (
		<ChartCard empty={dataEmpty} grid={grid} title={t`CPU Power Draw`} description={t`Average CPU package power`}>
			<AreaChartDefault
				chartData={chartData}
				dataPoints={[
					{
						label: t`CPU Power Draw`,
						dataKey: ({ stats }) => stats?.cpupw,
						color: 1,
						opacity: 0.4,
					},
				]}
				tickFormatter={(val) => `${toFixedFloat(val, 2)} W`}
				contentFormatter={({ value }) => `${decimalString(value)} W`}
			/>
		</ChartCard>
	)
}

export function ContainerCpuChart({
	chartData,
	grid,
	dataEmpty,
	isPodman,
	cpuConfig,
	hiddenContainers,
}: {
	chartData: ChartData
	grid: boolean
	dataEmpty: boolean
	isPodman: boolean
	cpuConfig: ChartConfig
	hiddenContainers?: ReadonlySet<string>
}) {
	const aggregate = hiddenContainers === undefined
	const { filter, dataPoints } = useContainerDataPoints(
		cpuConfig,
		(key, data) => data[key]?.c ?? null,
		hiddenContainers
	)

	return (
		<ChartCard
			empty={dataEmpty}
			grid={grid}
			title={aggregate ? dockerOrPodman(t`Docker CPU Usage`, isPodman) : t`CPU Usage`}
			description={aggregate ? t`Average CPU utilization of containers` : undefined}
			cornerEl={aggregate ? <FilterBar /> : null}
		>
			<AreaChartDefault
				chartData={chartData}
				customData={chartData.containerData}
				dataPoints={dataPoints}
				tickFormatter={(val) => `${toFixedFloat(val, 2)}%`}
				contentFormatter={({ value }) => `${decimalString(value)}%`}
				showTotal={aggregate}
				legend={!aggregate}
				reverseStackOrder={aggregate}
				filter={filter}
				truncate={true}
				itemSorter={(a, b) => b.value - a.value}
			/>
		</ChartCard>
	)
}
