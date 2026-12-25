import { t } from "@lingui/core/macro"

export const hostSectionLabels = {
	temperatures: () => t`Temperatures & Sensors`,
	"cpu-memory": () => t`CPU & Memory`,
	gpu: () => t`GPU`,
	storage: () => t`Storage`,
	network: () => t`Network`,
	services: () => t`Services & Updates`,
}

export type HostSection = keyof typeof hostSectionLabels
export const defaultHostSectionOrder = Object.keys(hostSectionLabels) as HostSection[]

export function getHostSectionOrder(savedOrder?: HostSection[]): HostSection[] {
	const order = Array.isArray(savedOrder) ? savedOrder : []
	return [...new Set([...order, ...defaultHostSectionOrder])].filter(
		(section) => typeof section === "string" && Object.hasOwn(hostSectionLabels, section)
	)
}

export const systemChartGroups = {
	temperatures: {
		label: hostSectionLabels.temperatures,
		charts: {
			temperature: () => t`Temperature`,
			fans: () => t`Fans`,
			battery: () => t`Battery`,
		},
	},
	"cpu-memory": {
		label: hostSectionLabels["cpu-memory"],
		charts: {
			cpu: () => t`CPU Usage`,
			cpuPower: () => t`CPU Power Draw`,
			load: () => t`Load Average`,
			memory: () => t`Memory Usage`,
			swap: () => t`Swap Usage`,
		},
	},
	gpu: {
		label: hostSectionLabels.gpu,
		charts: {
			gpuPower: () => t`GPU Power Draw`,
			gpuEngines: () => t`GPU Engines`,
			gpuUsage: () => t`GPU Usage`,
			gpuVram: () => t`GPU Memory`,
		},
	},
	storage: {
		label: hostSectionLabels.storage,
		charts: {
			diskUsage: () => t`Disk Usage`,
			diskIO: () => t`Disk I/O`,
			zfsUsage: () => t`ZFS Pool Usage`,
			zfsIO: () => t`ZFS Pool I/O`,
		},
	},
	network: {
		label: hostSectionLabels.network,
		charts: {
			bandwidth: () => t`Bandwidth`,
			wifi: () => t`Wi-Fi signal`,
		},
	},
	containers: {
		label: () => t`Containers`,
		charts: {
			containerCpu: () => t`CPU Usage`,
			containerMemory: () => t`Memory Usage`,
			containerNetwork: () => t`Network I/O`,
		},
	},
} as const

export type SystemChartGroup = keyof typeof systemChartGroups
type ChartKeys<Group> = Group extends { charts: infer Charts } ? keyof Charts : never
export type SystemChart = ChartKeys<(typeof systemChartGroups)[SystemChartGroup]>
export type SystemChartOrder = Partial<Record<SystemChartGroup, SystemChart[]>>

export function getChartOrder(group: SystemChartGroup, preferences?: SystemChartOrder): SystemChart[] {
	const charts = systemChartGroups[group].charts
	const saved = preferences?.[group]
	const order = Array.isArray(saved) ? saved : []
	return [...new Set([...order, ...(Object.keys(charts) as SystemChart[])])].filter(
		(chart) => typeof chart === "string" && Object.hasOwn(charts, chart)
	)
}

// Keep the per-device pairing until the user reorders the chart types in that section.
export function getCustomChartOrder(group: SystemChartGroup, preferences?: SystemChartOrder) {
	const order = getChartOrder(group, preferences)
	const defaultOrder = Object.keys(systemChartGroups[group].charts)
	return order.some((chart, index) => chart !== defaultOrder[index]) ? order : undefined
}
