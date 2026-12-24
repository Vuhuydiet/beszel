import { t } from "@lingui/core/macro"

export const systemChartGroups = [
	{
		label: () => t`Temperatures & Sensors`,
		charts: {
			temperature: () => t`Temperature`,
			fans: () => t`Fans`,
			battery: () => t`Battery`,
		},
	},
	{
		label: () => t`CPU & Memory`,
		charts: {
			cpu: () => t`CPU Usage`,
			cpuPower: () => t`CPU Power Draw`,
			load: () => t`Load Average`,
			memory: () => t`Memory Usage`,
			swap: () => t`Swap Usage`,
		},
	},
	{
		label: () => t`GPU`,
		charts: {
			gpuUsage: () => t`GPU Usage`,
			gpuVram: () => t`GPU Memory`,
			gpuEngines: () => t`GPU Engines`,
			gpuPower: () => t`GPU Power Draw`,
		},
	},
	{
		label: () => t`Storage`,
		charts: {
			diskUsage: () => t`Disk Usage`,
			diskIO: () => t`Disk I/O`,
			zfsUsage: () => t`ZFS Pool Usage`,
			zfsIO: () => t`ZFS Pool I/O`,
		},
	},
	{
		label: () => t`Network`,
		charts: {
			bandwidth: () => t`Bandwidth`,
			wifi: () => t`Wi-Fi signal`,
		},
	},
	{
		label: () => t`Containers`,
		charts: {
			containerCpu: () => t`CPU Usage`,
			containerMemory: () => t`Memory Usage`,
			containerNetwork: () => t`Network I/O`,
		},
	},
] as const

type ChartKeys<Group> = Group extends { charts: infer Charts } ? keyof Charts : never
export type SystemChart = ChartKeys<(typeof systemChartGroups)[number]>
