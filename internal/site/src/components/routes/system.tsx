import { memo, useState, useSyncExternalStore } from "react"
import { Trans, useLingui } from "@lingui/react/macro"
import { useStore } from "@nanostores/react"
import { $userSettings } from "@/lib/stores"
import {
	getChartOrder,
	getCustomChartOrder,
	getHostSectionOrder,
	hostSectionLabels,
	type SystemChart,
} from "@/lib/system-charts"
import { connectedWiFi } from "@/lib/wifi"
import { compareSemVer, parseSemVer, supportsNetworkMonitors } from "@/lib/utils"
import { SystemStatus } from "@/lib/enums"
import type { GPUData } from "@/types"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { renderChartCards, SystemChartGrids, type SystemChartCard } from "./system/chart-order"
import InfoBar from "./system/info-bar"
import { useSystemData } from "./system/use-system-data"
import { CpuChart, CpuPowerChart } from "./system/charts/cpu-charts"
import { hasSwapData, MemoryChart, SwapChart } from "./system/charts/memory-charts"
import { DiskUsageChart, DiskIOChart, extraFsChartCards } from "./system/charts/disk-charts"
import { zfsChartCards } from "./system/charts/storage-pool-charts"
import { BandwidthChart } from "./system/charts/network-charts"
import { TemperatureChart, FanChart, BatteryChart } from "./system/charts/sensor-charts"
import { WiFiChart } from "./system/charts/wifi-chart"
import { GpuPowerChart, GpuCharts } from "./system/charts/gpu-charts"
import {
	LazyNetworkMonitorsTable,
	LazyPackageUpdatesTable,
	LazySmartTable,
	LazySystemdTable,
	LazyZfsTable,
	SystemdTable,
} from "./system/lazy-tables"
import { LoadAverageChart } from "./system/charts/load-average-chart"
import {
	ChevronRightIcon,
	ContainerIcon,
	CpuIcon,
	HardDriveIcon,
	NetworkIcon,
	PackageIcon,
	TerminalSquareIcon,
} from "lucide-react"
import { GpuIcon } from "../ui/icons"
import { ContainerPanel } from "./system/container-panel"

const SEMVER_0_14_0 = parseSemVer("0.14.0")
const SEMVER_0_15_0 = parseSemVer("0.15.0")

function subscribeToSectionTab(onChange: () => void) {
	window.addEventListener("hashchange", onChange)
	return () => window.removeEventListener("hashchange", onChange)
}

function getSectionTab() {
	return window.location.hash === "#containers" ? "containers" : "sections"
}

export default memo(function SystemDetail({ id }: { id: string }) {
	const systemData = useSystemData(id)
	const { t } = useLingui()
	const { hiddenCharts, hostSectionOrder, chartOrder } = useStore($userSettings)
	const showChart = (chart: SystemChart) => !hiddenCharts?.includes(chart)
	const sectionTab = useSyncExternalStore(subscribeToSectionTab, getSectionTab)

	const {
		system,
		systemStats,
		chartLoading,
		chartData,
		containerChartConfigs,
		details,
		grid,
		setGrid,
		displayMode,
		setDisplayMode,
		activeTab,
		setActiveTab,
		mountedTabs,
		tabsRef,
		maxValues,
		isLongerChart,
		showMax,
		dataEmpty,
		isPodman,
		lastGpus,
		hasGpuEnginesData,
		hasGpuPowerData,
	} = systemData

	// extra margin to add to bottom of page, specifically for temperature chart,
	// where the tooltip can go past the bottom of the page if lots of sensors
	const [pageBottomExtraMargin, setPageBottomExtraMargin] = useState(0)
	const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({})

	if (!system.id) {
		return null
	}

	const hasContainers = Object.keys(containerChartConfigs.cpu).length > 0
	const maybeHasSmartData = compareSemVer(chartData.agentVersion, SEMVER_0_15_0) >= 0
	const supportsContainersTable = compareSemVer(chartData.agentVersion, SEMVER_0_14_0) >= 0
	const hasSystemd = system.info.sv
	const lastStats = systemStats.at(-1)?.stats
	const gpus = (lastGpus ?? {}) as Record<string, GPUData>
	const hasZfs = Object.keys(lastStats?.z ?? {}).length > 0
	const hasNetworkMonitors = supportsNetworkMonitors(system)
	// Counts key the table so it refetches the list only after a new check.
	const packageUpdates = system.status === SystemStatus.Up ? system.info.pu?.join(",") : undefined

	const coreProps = { chartData, grid, dataEmpty, showMax, isLongerChart, maxValues }
	const chartGrid = "grid xl:grid-cols-2 gap-4"
	const temperature = showChart("temperature") && lastStats?.t && (
		<TemperatureChart
			{...coreProps}
			setPageBottomExtraMargin={displayMode === "tabs" ? setPageBottomExtraMargin : undefined}
		/>
	)
	const fans = showChart("fans") && lastStats?.f && <FanChart {...coreProps} />
	const battery = showChart("battery") && systemStats.some(({ stats }) => stats?.bat || stats?.bats) && (
		<BatteryChart system={system} {...coreProps} />
	)
	const cpu = showChart("cpu") && <CpuChart {...coreProps} />
	const cpuPower = showChart("cpuPower") && systemStats.some(({ stats }) => stats?.cpupw !== undefined) && (
		<CpuPowerChart {...coreProps} />
	)
	const load = showChart("load") && <LoadAverageChart {...coreProps} />
	const memory = showChart("memory") && <MemoryChart {...coreProps} />
	const swap = showChart("swap") && hasSwapData(lastStats) && (
		<SwapChart {...coreProps} systemStats={systemStats} />
	)
	const cpuCards = renderChartCards(
		[
			{ chart: "cpu", content: cpu },
			{ chart: "cpuPower", content: cpuPower },
			{ chart: "load", content: load },
			{ chart: "memory", content: memory },
			{ chart: "swap", content: swap },
		],
		getChartOrder("cpu-memory", chartOrder)
	)
	const sensorCards = renderChartCards(
		[
			{ chart: "temperature", content: temperature },
			{ chart: "fans", content: fans },
			{ chart: "battery", content: battery },
		],
		getChartOrder("temperatures", chartOrder)
	)
	const showGpuPower = showChart("gpuPower") && hasGpuPowerData
	const showGpuEngines = showChart("gpuEngines") && hasGpuEnginesData
	const showGpuUsage = showChart("gpuUsage") && Object.keys(gpus).length > 0
	const showGpuVram = showChart("gpuVram") && Object.values(gpus).some((gpu) => (gpu.mt ?? 0) > 0)
	const gpu = (showGpuPower || showGpuEngines || showGpuUsage || showGpuVram) && (
		<GpuCharts
			{...coreProps}
			lastGpus={gpus}
			hasGpuEnginesData={showGpuEngines}
			showUsage={showGpuUsage}
			showVram={showGpuVram}
			order={getCustomChartOrder("gpu", chartOrder)}
		>
			{showGpuPower && <GpuPowerChart {...coreProps} />}
		</GpuCharts>
	)
	const showDiskUsage = showChart("diskUsage")
	const showDiskIO = showChart("diskIO")
	const showZfsUsage = showChart("zfsUsage") && Object.values(lastStats?.z ?? {}).some((pool) => !pool.hu)
	const showZfsIO = showChart("zfsIO") && Object.values(lastStats?.z ?? {}).some((pool) => !pool.hi)
	const rootCards: SystemChartCard[] = [
		{ chart: "diskUsage", content: showDiskUsage && <DiskUsageChart systemData={systemData} /> },
		{ chart: "diskIO", content: showDiskIO && <DiskIOChart systemData={systemData} /> },
	]
	const extraCards = extraFsChartCards(systemData, showDiskUsage, showDiskIO)
	const poolCards = zfsChartCards(systemData, showZfsUsage, showZfsIO)
	const storageOrder = getCustomChartOrder("storage", chartOrder)
	const storage = (showDiskUsage || showDiskIO || showZfsUsage || showZfsIO || hasZfs || maybeHasSmartData) && (
		<>
			<SystemChartGrids groups={[rootCards, extraCards, poolCards]} order={storageOrder} />
			{hasZfs && <LazyZfsTable systemId={system.id} />}
			{maybeHasSmartData && <LazySmartTable systemId={system.id} />}
		</>
	)
	const bandwidth = showChart("bandwidth") && <BandwidthChart {...coreProps} systemStats={systemStats} />
	const wifi = showChart("wifi") &&
		connectedWiFi(system).some(
			([id, wifi]) => wifi.r !== undefined || systemStats.some(({ stats }) => stats?.wf?.[id] !== undefined)
		) && <WiFiChart system={system} {...coreProps} />
	const network = (bandwidth || wifi || hasNetworkMonitors) && (
		<>
			{(bandwidth || wifi) && (
				<div className={chartGrid}>
					{renderChartCards(
						[
							{ chart: "bandwidth", content: bandwidth },
							{ chart: "wifi", content: wifi },
						],
						getChartOrder("network", chartOrder)
					)}
				</div>
			)}
			{hasNetworkMonitors && <LazyNetworkMonitorsTable systemId={system.id} />}
		</>
	)
	const containers = (
		<ContainerPanel
			systemId={system.id}
			{...coreProps}
			isPodman={isPodman}
			configs={containerChartConfigs}
			chartLoading={chartLoading}
			showChart={showChart}
			order={getChartOrder("containers", chartOrder)}
			supportsContainersTable={supportsContainersTable}
		/>
	)
	const emptyView = (
		<p className="px-1 py-2 text-sm text-muted-foreground">
			<Trans>No charts or tables to display.</Trans>
		</p>
	)

	function sectionedLayout() {
		function setSectionCollapsed(sectionId: string, collapsed: boolean) {
			setCollapsedSections((current) =>
				Boolean(current[sectionId]) === collapsed ? current : { ...current, [sectionId]: collapsed }
			)
		}

		const sectionContent = {
			temperatures: (temperature || fans || battery) && <div className={chartGrid}>{sensorCards}</div>,
			"cpu-memory": (cpu || cpuPower || load || memory || swap) && <div className={chartGrid}>{cpuCards}</div>,
			gpu,
			storage,
			network,
			services: (hasSystemd || packageUpdates) && (
				<>
					{hasSystemd && <LazySystemdTable systemId={system.id} />}
					{packageUpdates && <LazyPackageUpdatesTable systemId={system.id} counts={packageUpdates} />}
				</>
			),
		}
		const servicesTitle = !hasSystemd ? t`Package Updates` : packageUpdates ? hostSectionLabels.services() : t`Services`
		const sections = getHostSectionOrder(hostSectionOrder)
			.filter((id) => sectionContent[id])
			.map((id) => ({
				id,
				title: id === "services" ? servicesTitle : hostSectionLabels[id](),
				content: sectionContent[id],
			}))

		if (sections.length === 0) return emptyView

		return (
			<>
				<nav aria-label={t`Chart sections`} className="flex flex-wrap gap-2 rounded-lg border bg-card p-2">
					{sections.map(({ id, title }) => (
						<a
							key={id}
							href={`#${id}`}
							onClick={() => setSectionCollapsed(id, false)}
							className="rounded-md px-2.5 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
						>
							{title}
						</a>
					))}
				</nav>
				<div className="grid min-w-0 gap-7 [&_.text-card-title]:text-lg">
					{sections.map(({ id, title, content }) => {
						const expanded = !collapsedSections[id]

						return (
							<section
								key={id}
								id={id}
								tabIndex={-1}
								aria-labelledby={`${id}-heading`}
								className="grid min-w-0 scroll-mt-4 gap-4"
							>
								<h2 id={`${id}-heading`} className="border-b pb-2 text-2xl font-semibold">
									<button
										type="button"
										aria-expanded={expanded}
										aria-controls={`${id}-content`}
										onClick={() => setSectionCollapsed(id, expanded)}
										className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-sm text-start hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
									>
										{title}
										<ChevronRightIcon
											aria-hidden="true"
											className="size-5 shrink-0 text-muted-foreground group-aria-expanded:rotate-90 motion-safe:transition-transform"
										/>
									</button>
								</h2>
								<div id={`${id}-content`} hidden={!expanded} className="grid min-w-0 gap-4">
									{content}
								</div>
							</section>
						)
					})}
				</div>
			</>
		)
	}

	function tabbedLayout() {
		const tabs = [
			{
				id: "core",
				title: <Trans context="Core system metrics">Core</Trans>,
				Icon: CpuIcon,
				content: (cpu || cpuPower || load || memory || swap || temperature || fans || battery) && (
					<div className={chartGrid}>
						{cpuCards}
						{sensorCards}
						{temperature && pageBottomExtraMargin > 0 && <div style={{ marginBottom: pageBottomExtraMargin }} />}
					</div>
				),
			},
			{ id: "network", title: <Trans>Network</Trans>, Icon: NetworkIcon, content: network },
			{ id: "disk", title: <Trans>Disk</Trans>, Icon: HardDriveIcon, content: storage },
			{ id: "gpu", title: <Trans>GPU</Trans>, Icon: GpuIcon, content: gpu },
			{
				id: "containers",
				title: <Trans>Containers</Trans>,
				Icon: ContainerIcon,
				content: hasContainers && containers,
			},
			{
				id: "services",
				title: <Trans>Services</Trans>,
				Icon: TerminalSquareIcon,
				content: hasSystemd && <SystemdTable systemId={system.id} />,
			},
			{
				id: "updates",
				title: <Trans>Updates</Trans>,
				Icon: PackageIcon,
				content: packageUpdates && <LazyPackageUpdatesTable systemId={system.id} counts={packageUpdates} />,
			},
		].filter(({ content }) => Boolean(content))

		tabsRef.current = tabs.map(({ id }) => id)
		if (tabs.length === 0) return emptyView

		const selectedTab = tabsRef.current.includes(activeTab) ? activeTab : tabs[0].id

		return (
			<Tabs value={selectedTab} onValueChange={setActiveTab} className="contents">
				<TabsList className="h-11 p-1.5 w-full shadow-xs overflow-auto justify-start">
					{tabs.map(({ id, title, Icon }) => (
						<TabsTrigger key={id} value={id} className="w-full flex items-center gap-1.5">
							<Icon className="size-3.5" />
							{title}
						</TabsTrigger>
					))}
				</TabsList>
				{tabs.map(({ id, content }) => {
					const selected = id === selectedTab
					const defer = id === "network" || id === "disk" || id === "containers" || id === "updates"
					return (
						<TabsContent key={id} value={id} forceMount className={selected ? "contents" : "hidden"}>
							{(!defer || selected || mountedTabs.has(id)) && content}
						</TabsContent>
					)
				})}
			</Tabs>
		)
	}

	return (
		<div className="grid gap-4 mb-14 overflow-x-clip">
			{/* system info */}
			<InfoBar
				system={system}
				chartData={chartData}
				grid={grid}
				setGrid={setGrid}
				displayMode={displayMode}
				setDisplayMode={setDisplayMode}
				details={details}
			/>

			{displayMode === "tabs" ? (
				tabbedLayout()
			) : (
				<Tabs
					value={sectionTab}
					onValueChange={(tab) => {
						window.location.hash = tab === "containers" ? "#containers" : ""
					}}
					className="contents"
				>
					<TabsList aria-label={t`System views`} className="w-full">
						<TabsTrigger value="sections" className="flex-1">
							<Trans>Host</Trans>
						</TabsTrigger>
						<TabsTrigger value="containers" className="flex-1">
							<Trans>Containers</Trans>
						</TabsTrigger>
					</TabsList>
					<TabsContent value="sections" forceMount className={sectionTab === "sections" ? "contents" : "hidden"}>
						{sectionedLayout()}
					</TabsContent>
					<TabsContent value="containers" className="mt-0 grid min-w-0 gap-4 [&_.text-card-title]:text-lg">
						{containers}
					</TabsContent>
				</Tabs>
			)}
		</div>
	)
})
