import { memo, useState, useSyncExternalStore } from "react"
import { t } from "@lingui/core/macro"
import { Trans } from "@lingui/react/macro"
import { compareSemVer, parseSemVer, supportsNetworkMonitors } from "@/lib/utils"
import { SystemStatus } from "@/lib/enums"
import type { GPUData } from "@/types"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import InfoBar from "./system/info-bar"
import { useSystemData } from "./system/use-system-data"
import { CpuChart, ContainerCpuChart } from "./system/charts/cpu-charts"
import { MemoryChart, ContainerMemoryChart, SwapChart } from "./system/charts/memory-charts"
import { RootDiskCharts, ExtraFsCharts } from "./system/charts/disk-charts"
import { ZfsCharts } from "./system/charts/storage-pool-charts"
import { BandwidthChart, ContainerNetworkChart } from "./system/charts/network-charts"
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
import ContainersTable from "../containers-table/containers-table"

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
		hasGpuData,
		hasGpuEnginesData,
		hasGpuPowerData,
	} = systemData

	// extra margin to add to bottom of page, specifically for temperature chart,
	// where the tooltip can go past the bottom of the page if lots of sensors
	const [pageBottomExtraMargin, setPageBottomExtraMargin] = useState(0)
	const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({})
	const [selectedContainer, setSelectedContainer] = useState("")

	if (!system.id) {
		return null
	}

	const containerNames = Object.keys(containerChartConfigs.cpu).sort((a, b) => a.localeCompare(b))
	const hasContainers = containerNames.length > 0
	const containerName = containerNames.includes(selectedContainer) ? selectedContainer : containerNames[0]
	const maybeHasSmartData = compareSemVer(chartData.agentVersion, SEMVER_0_15_0) >= 0
	const supportsContainersTable = compareSemVer(chartData.agentVersion, SEMVER_0_14_0) >= 0
	const hasSystemd = system.info.sv
	const hasGpu = hasGpuData || hasGpuPowerData
	const hasZfs = Object.keys(systemStats.at(-1)?.stats?.z ?? {}).length > 0
	const hasNetworkMonitors = supportsNetworkMonitors(system)
	// counts key the table so it refetches the list only after a new check
	const packageUpdates = system.status === SystemStatus.Up ? system.info.pu?.join(",") : undefined

	// keep tabsRef in sync for keyboard navigation
	const tabs = ["core", "network", "disk"]
	if (hasGpu) tabs.push("gpu")
	if (hasContainers) tabs.push("containers")
	if (hasSystemd) tabs.push("services")
	if (packageUpdates) tabs.push("updates")
	tabsRef.current = tabs

	// shared chart props
	const coreProps = { chartData, grid, dataEmpty, showMax, isLongerChart, maxValues }

	function containerPanel(containerName?: string) {
		const containerProps = { chartData, grid, dataEmpty, isPodman, containerName }
		return (
			<>
				{hasContainers ? (
					<div className="grid xl:grid-cols-2 gap-4">
						<ContainerCpuChart {...containerProps} cpuConfig={containerChartConfigs.cpu} />
						<ContainerMemoryChart {...containerProps} memoryConfig={containerChartConfigs.memory} />
						<ContainerNetworkChart {...containerProps} networkConfig={containerChartConfigs.network} />
					</div>
				) : (
					!chartLoading && (
						<p className="px-1 py-2 text-sm text-muted-foreground">
							<Trans>No container metrics in this time range.</Trans>
						</p>
					)
				)}
				{supportsContainersTable && <ContainersTable systemId={system.id} />}
			</>
		)
	}

	function sectionedLayout() {
		function setSectionCollapsed(sectionId: string, collapsed: boolean) {
			setCollapsedSections((current) =>
				Boolean(current[sectionId]) === collapsed ? current : { ...current, [sectionId]: collapsed }
			)
		}

		const chartGrid = "grid xl:grid-cols-2 gap-4"
		const hasSensors = dataEmpty || systemStats.some(({ stats }) => stats?.t || stats?.f || stats?.bat || stats?.bats)
		const sections = [
			{
				id: "temperatures",
				title: <Trans>Temperatures &amp; Sensors</Trans>,
				content: hasSensors && (
					<div className={chartGrid}>
						<TemperatureChart {...coreProps} />
						<FanChart {...coreProps} />
						<BatteryChart system={system} {...coreProps} />
					</div>
				),
			},
			{
				id: "cpu-memory",
				title: <Trans>CPU &amp; Memory</Trans>,
				content: (
					<div className={chartGrid}>
						<CpuChart {...coreProps} />
						<LoadAverageChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />
						<MemoryChart {...coreProps} />
						<SwapChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} systemStats={systemStats} />
					</div>
				),
			},
			{
				id: "gpu",
				title: <Trans>GPU</Trans>,
				content: hasGpu && (
					<GpuCharts
						chartData={chartData}
						grid={grid}
						dataEmpty={dataEmpty}
						lastGpus={(lastGpus ?? {}) as Record<string, GPUData>}
						hasGpuEnginesData={hasGpuEnginesData}
					>
						{hasGpuPowerData && <GpuPowerChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}
					</GpuCharts>
				),
			},
			{
				id: "storage",
				title: <Trans>Storage</Trans>,
				content: (
					<>
						<div className={chartGrid}>
							<RootDiskCharts systemData={systemData} />
						</div>
						<ExtraFsCharts systemData={systemData} />
						{hasZfs && <ZfsCharts systemData={systemData} />}
						{hasZfs && <LazyZfsTable systemId={system.id} />}
						{maybeHasSmartData && <LazySmartTable systemId={system.id} />}
					</>
				),
			},
			{
				id: "network",
				title: <Trans>Network</Trans>,
				content: (
					<>
						<div className={chartGrid}>
							<BandwidthChart {...coreProps} systemStats={systemStats} />
							<WiFiChart system={system} {...coreProps} />
						</div>
						{hasNetworkMonitors && <LazyNetworkMonitorsTable systemId={system.id} />}
					</>
				),
			},
			{
				id: "services",
				title:
					hasSystemd && packageUpdates ? (
						<Trans>Services &amp; Updates</Trans>
					) : hasSystemd ? (
						<Trans>Services</Trans>
					) : (
						<Trans>Package Updates</Trans>
					),
				content: (hasSystemd || packageUpdates) && (
					<>
						{hasSystemd && <LazySystemdTable systemId={system.id} />}
						{packageUpdates && <LazyPackageUpdatesTable systemId={system.id} counts={packageUpdates} />}
					</>
				),
			},
		].filter(({ content }) => Boolean(content))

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
		return (
			<Tabs value={activeTab} onValueChange={setActiveTab} className="contents">
				<TabsList className="h-11 p-1.5 w-full shadow-xs overflow-auto justify-start">
					<TabsTrigger value="core" className="w-full flex items-center gap-1.5">
						<CpuIcon className="size-3.5" />
						<Trans context="Core system metrics">Core</Trans>
					</TabsTrigger>
					<TabsTrigger value="network" className="w-full flex items-center gap-1.5">
						<NetworkIcon className="size-3.5" />
						<Trans>Network</Trans>
					</TabsTrigger>
					<TabsTrigger value="disk" className="w-full flex items-center gap-1.5">
						<HardDriveIcon className="size-3.5" />
						<Trans>Disk</Trans>
					</TabsTrigger>
					{hasGpu && (
						<TabsTrigger value="gpu" className="w-full flex items-center gap-2">
							<GpuIcon className="size-3.5" />
							<Trans>GPU</Trans>
						</TabsTrigger>
					)}
					{hasContainers && (
						<TabsTrigger value="containers" className="w-full flex items-center gap-2">
							<ContainerIcon className="size-3.5" />
							<Trans>Containers</Trans>
						</TabsTrigger>
					)}
					{hasSystemd && (
						<TabsTrigger value="services" className="w-full flex items-center gap-2">
							<TerminalSquareIcon className="size-3.5" />
							<Trans>Services</Trans>
						</TabsTrigger>
					)}
					{packageUpdates && (
						<TabsTrigger value="updates" className="w-full flex items-center gap-2">
							<PackageIcon className="size-3.5" />
							<Trans>Updates</Trans>
						</TabsTrigger>
					)}
				</TabsList>

				<TabsContent value="core" forceMount className={activeTab === "core" ? "contents" : "hidden"}>
					<div className="grid xl:grid-cols-2 gap-4">
						<CpuChart {...coreProps} />
						<LoadAverageChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />
						<MemoryChart {...coreProps} />
						<SwapChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} systemStats={systemStats} />
						<TemperatureChart {...coreProps} setPageBottomExtraMargin={setPageBottomExtraMargin} />
						<FanChart {...coreProps} />
						<BatteryChart system={system} {...coreProps} />
						{pageBottomExtraMargin > 0 && <div style={{ marginBottom: pageBottomExtraMargin }}></div>}
					</div>
				</TabsContent>

				<TabsContent value="network" forceMount className={activeTab === "network" ? "contents" : "hidden"}>
					{mountedTabs.has("network") && (
						<>
							<div className="grid xl:grid-cols-2 gap-4">
								<BandwidthChart {...coreProps} systemStats={systemStats} />
								<WiFiChart system={system} {...coreProps} />
							</div>
							{hasNetworkMonitors && <LazyNetworkMonitorsTable systemId={system.id} />}
						</>
					)}
				</TabsContent>

				<TabsContent value="disk" forceMount className={activeTab === "disk" ? "contents" : "hidden"}>
					{mountedTabs.has("disk") && (
						<>
							<div className="grid xl:grid-cols-2 gap-4">
								<RootDiskCharts systemData={systemData} />
							</div>
							<ExtraFsCharts systemData={systemData} />
							{hasZfs && <ZfsCharts systemData={systemData} />}
							{hasZfs && <LazyZfsTable systemId={system.id} />}
							{maybeHasSmartData && <LazySmartTable systemId={system.id} />}
						</>
					)}
				</TabsContent>

				{hasGpu && (
					<TabsContent value="gpu" forceMount className={activeTab === "gpu" ? "contents" : "hidden"}>
						<GpuCharts
							chartData={chartData}
							grid={grid}
							dataEmpty={dataEmpty}
							lastGpus={(lastGpus ?? {}) as Record<string, GPUData>}
							hasGpuEnginesData={hasGpuEnginesData}
						>
							{hasGpuPowerData && <GpuPowerChart chartData={chartData} grid={grid} dataEmpty={dataEmpty} />}
						</GpuCharts>
					</TabsContent>
				)}

				{hasContainers && (
					<TabsContent value="containers" forceMount className={activeTab === "containers" ? "contents" : "hidden"}>
						{mountedTabs.has("containers") && containerPanel()}
					</TabsContent>
				)}

				{hasSystemd && (
					<TabsContent value="services" forceMount className={activeTab === "services" ? "contents" : "hidden"}>
						{mountedTabs.has("services") && <SystemdTable systemId={system.id} />}
					</TabsContent>
				)}

				{packageUpdates && (
					<TabsContent value="updates" forceMount className={activeTab === "updates" ? "contents" : "hidden"}>
						{mountedTabs.has("updates") && <LazyPackageUpdatesTable systemId={system.id} counts={packageUpdates} />}
					</TabsContent>
				)}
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
							<Trans>Sections</Trans>
						</TabsTrigger>
						<TabsTrigger value="containers" className="flex-1">
							<Trans>Containers</Trans>
						</TabsTrigger>
					</TabsList>
					<TabsContent value="sections" forceMount className={sectionTab === "sections" ? "contents" : "hidden"}>
						{sectionedLayout()}
					</TabsContent>
					<TabsContent value="containers" className="mt-0 grid min-w-0 gap-4 [&_.text-card-title]:text-lg">
						{hasContainers && (
							<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
								<label htmlFor="metrics-container" className="text-sm font-medium">
									<Trans>Container</Trans>
								</label>
								<Select value={containerName} onValueChange={setSelectedContainer}>
									<SelectTrigger id="metrics-container" className="sm:w-72">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{containerNames.map((name) => (
											<SelectItem key={name} value={name}>
												{name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						)}
						{containerPanel(containerName)}
					</TabsContent>
				</Tabs>
			)}
		</div>
	)
})
