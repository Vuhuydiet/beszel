import { Fragment, type ReactNode } from "react"
import type { SystemChart } from "@/lib/system-charts"

export type SystemChartCard = { chart: SystemChart; id?: string; content: ReactNode }

export function renderChartCards(cards: SystemChartCard[], order?: SystemChart[]) {
	const sorted = order ? [...cards].sort((a, b) => order.indexOf(a.chart) - order.indexOf(b.chart)) : cards
	return sorted.map(({ chart, id, content }) => <Fragment key={id ?? chart}>{content}</Fragment>)
}

export function SystemChartGrids({ groups, order }: { groups: SystemChartCard[][]; order?: SystemChart[] }) {
	return (order ? [groups.flat()] : groups).map((cards) => {
		const visible = cards.filter(({ content }) => content)
		if (visible.length === 0) return null
		const first = visible[0]
		return (
			<div key={first.id ?? first.chart} className="grid xl:grid-cols-2 gap-4">
				{renderChartCards(visible, order)}
			</div>
		)
	})
}
